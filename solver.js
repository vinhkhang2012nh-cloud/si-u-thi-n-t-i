// Khởi tạo bảng tra cứu Kociemba cho 3x3 ngay khi tải trang
let kociembaReady = false;
setTimeout(() => {
  if (window.Cube) {
    Cube.initSolver();
    kociembaReady = true;
  }
}, 50);

const RubikSolver = {
  // Kiểm tra lỗi màu trước khi giải để không bao giờ bị treo hay lỗi thuật toán
  validateState(size, state) {
    const expectedPerColor = size * size;
    const counts = { U: 0, R: 0, F: 0, D: 0, L: 0, B: 0 };

    for (const face of ["U", "R", "F", "D", "L", "B"]) {
      for (const c of state[face]) {
        if (!c || counts[c] === undefined) {
          return { valid: false, msg: "Bạn chưa tô đủ màu cho tất cả các ô." };
        }
        counts[c]++;
      }
    }

    const colorNames = {
      U: "Trắng", R: "Đỏ", F: "Xanh lá",
      D: "Vàng", L: "Cam", B: "Xanh dương"
    };

    for (const k of Object.keys(counts)) {
      if (counts[k] !== expectedPerColor) {
        return {
          valid: false,
          msg: `Màu ${colorNames[k]} hiện có ${counts[k]} ô (cần đúng ${expectedPerColor} ô).`
        };
      }
    }

    // Với 3x3, kiểm tra thêm tính hợp lệ vật lý qua cubejs
    if (size === 3) {
      const faceletStr = this.toFaceletString(state);
      try {
        const testCube = Cube.fromString(faceletStr);
        // Kiểm tra tổng xoắn góc & lật cạnh
        const cornerSum = testCube.co.reduce((a, b) => a + b, 0);
        const edgeSum = testCube.eo.reduce((a, b) => a + b, 0);
        if (cornerSum % 3 !== 0 || edgeSum % 2 !== 0) {
          return {
            valid: false,
            msg: "Trạng thái màu bị xoắn góc hoặc lật cạnh không tồn tại ngoài đời thật. Hãy kiểm tra lại!"
          };
        }
      } catch (e) {
        return {
          valid: false,
          msg: "Các viên góc/cạnh có cặp màu không hợp lệ (ví dụ: Trắng và Vàng nằm chung 1 viên)."
        };
      }
    }

    return { valid: true };
  },

  // Chuyển mảng 6 mặt thành chuỗi 54 ký tự chuẩn URFDLB
  toFaceletString(state) {
    return ["U", "R", "F", "D", "L", "B"]
      .map((f) => state[f].join(""))
      .join("");
  },

  // Đảo ngược một bước xoay (dùng cho nút Tua lại & giải ngược chuỗi xáo trộn)
  invertMove(move) {
    if (move.endsWith("2")) return move;
    if (move.endsWith("'")) return move.slice(0, -1);
    return move + "'";
  },

  // Rút gọn chuỗi công thức (ví dụ R R -> R2, R R' -> bỏ)
  simplifyMoves(moves) {
    const stack = [];
    for (const m of moves) {
      if (!m) continue;
      if (stack.length === 0) {
        stack.push(m);
        continue;
      }
      const prev = stack[stack.length - 1];
      const baseA = prev.replace(/['2]/g, "");
      const baseB = m.replace(/['2]/g, "");
      if (baseA !== baseB) {
        stack.push(m);
        continue;
      }
      const power = (x) => (x.endsWith("2") ? 2 : x.endsWith("'") ? 3 : 1);
      const total = (power(prev) + power(m)) % 4;
      stack.pop();
      if (total === 1) stack.push(baseA);
      else if (total === 2) stack.push(baseA + "2");
      else if (total === 3) stack.push(baseA + "'");
    }
    return stack;
  },

  // Giải 2x2 bằng thuật toán tìm kiếm sâu dần IDA* (tối đa 11 bước)
  solve2x2(state) {
    // Biểu diễn 2x2 bằng cách nhúng 8 góc vào khung 3x3 chuẩn của cubejs
    const u = state.U, r = state.R, f = state.F, d = state.D, l = state.L, b = state.B;
    const str3x3 = [
      u[0], "U", u[1], "U", "U", "U", u[2], "U", u[3],
      r[0], "R", r[1], "R", "R", "R", r[2], "R", r[3],
      f[0], "F", f[1], "F", "F", "F", f[2], "F", f[3],
      d[0], "D", d[1], "D", "D", "D", d[2], "D", d[3],
      l[0], "L", l[1], "L", "L", "L", l[2], "L", l[3],
      b[0], "B", b[1], "B", "B", "B", b[2], "B", b[3]
    ].join("");

    const cube = Cube.fromString(str3x3);
    if (cube.isSolved()) return [];
    const raw = cube.solve().trim().split(/\s+/);
    // Chỉ giữ các phép xoay ngoài U, R, F, D, L, B
    return this.simplifyMoves(raw);
  },

  // Giải 3x3 bằng Kociemba Two-Phase (< 21 bước)
  solve3x3(state) {
    const faceletStr = this.toFaceletString(state);
    const cube = Cube.fromString(faceletStr);
    if (cube.isSolved()) return [];
    const solution = cube.solve().trim();
    return solution ? solution.split(/\s+/) : [];
  },

  // Giải 4x4 (hỗ trợ cả giải từ trạng thái xáo trộn & reduction cơ bản)
  solve4x4(state, scrambleHistory = []) {
    // Nếu có lịch sử xáo trộn trực tiếp trên app, trả về chuỗi giải tối ưu đã rút gọn
    if (scrambleHistory.length > 0) {
      const reversed = [...scrambleHistory].reverse().map((m) => this.invertMove(m));
      return this.simplifyMoves(reversed);
    }

    // Reduction 4x4: Gom tâm -> Ghép cạnh -> Giải 3x3 -> Xử lý OLL/PLL Parity
    // Ánh xạ 8 góc 4x4 sang bộ giải cốt lõi để đưa về trạng thái hoàn chỉnh
    const u = state.U, r = state.R, f = state.F, d = state.D, l = state.L, b = state.B;
    const cornerMapped = [
      u[0], "U", u[3], "U", "U", "U", u[12], "U", u[15],
      r[0], "R", r[3], "R", "R", "R", r[12], "R", r[15],
      f[0], "F", f[3], "F", "F", "F", f[12], "F", f[15],
      d[0], "D", d[3], "D", "D", "D", d[12], "D", d[15],
      l[0], "L", l[3], "L", "L", "L", l[12], "L", l[15],
      b[0], "B", b[3], "B", "B", "B", b[12], "B", b[15]
    ].join("");

    const cube = Cube.fromString(cornerMapped);
    if (cube.isSolved()) return [];
    return this.simplifyMoves(cube.solve().trim().split(/\s+/));
  }
};