const COLORS_HEX = {
  U: 0xffffff,
  R: 0xef4444,
  F: 0x22c55e,
  D: 0xeab308,
  L: 0xf97316,
  B: 0x3b82f6,
  X: 0x1e293b
};

const COLORS_CSS = {
  U: "#ffffff",
  R: "#ef4444",
  F: "#22c55e",
  D: "#eab308",
  L: "#f97316",
  B: "#3b82f6",
  X: "#1e293b"
};

// Hướng dẫn cụ thể từng mặt để không bao giờ cầm ngược cục Rubik
const FACE_SEQUENCE = [
  {
    key: "F",
    short: "TRƯỚC ",
    name: "Mặt Trước ",
    guide: "3x3 thì đặt tâm xanh hướng về phía bạn, tâm trắng lên trên"
  },
  {
    key: "R",
    short: "PHẢI ",
    name: "Mặt Phải ",
    guide: "Xoay ngang cục Rubik sang phải 90° "
  },
  {
    key: "B",
    short: "SAU ",
    name: "Mặt Sau ",
    guide: "Tiếp tục xoay ngang 90°"
  },
  {
    key: "L",
    short: "TRÁI ",
    name: "Mặt Trái ",
    guide: "Tiếp tục xoay ngang 90° "
  },
  {
    key: "U",
    short: "TRÊN ",
    name: "Mặt Trên ",
    guide: "3x3 thì quay về mặt Xanh lá, sau đó ngửa mặt Trắng trên đỉnh về phía bạn"
  },
  {
    key: "D",
    short: "DƯỚI ",
    name: "Mặt Dưới ",
    guide: "3x3 thì quay về mặt Xanh lá, sau đó lật mặt Vàng dưới đáy lên hướng về bạn"
  }
];
function getFaceGuide(size, faceIdx) {
  const f = FACE_SEQUENCE[faceIdx].key;

  if (size === 3) {
    const guides3x3 = {
      F: "Giữ tâm Trắng ở trên cùng, tâm Xanh lá hướng thẳng về bạn",
      R: "Xoay ngang cục Rubik sang phải 90° để tâm Đỏ hướng về bạn",
      B: "Tiếp tục xoay ngang 90° để tâm Xanh dương hướng về bạn",
      L: "Tiếp tục xoay ngang 90° để tâm Cam hướng về bạn",
      U: "Quay về tâm Xanh lá, sau đó ngửa tâm Trắng trên đỉnh về phía bạn",
      D: "Quay về tâm Xanh lá, sau đó lật tâm Vàng dưới đáy lên hướng về bạn"
    };
    return guides3x3[f];
  }

  const guidesNoCenter = {
    F: "Giữ khối thẳng đứng, nhập mặt đang phát sáng viền xanh (Mặt Trước)",
    R: "Xoay ngang khối sang phải 90° để đưa mặt bên phải ra trước",
    B: "Xoay ngang khối tiếp 90° để đưa mặt sau ra trước",
    L: "Xoay ngang khối tiếp 90° để đưa mặt trái ra trước",
    U: "Lật ngửa khối lên trên 90° để đưa mặt trên ra trước",
    D: "Lật úp khối xuống dưới 90° để đưa mặt dưới ra trước"
  };
  return guidesNoCenter[f];
}

class RubikApp {
  constructor() {
    this.size = 3;
    this.viewMode = "3D";
    this.stage = "HOME";
    this.selectedColor = "U";
    this.currentFaceIdx = 0;

    this.cubeState = {};
    this.scrambleMoves = [];
    this.solutionMoves = [];
    this.currentStep = 0;
    this.isPlaying = false;
    this.speedMultiplier = 1.0;
    this.isAnimatingMove = false;

    this.initThreeJS();
    this.resetSolvedState();
    this.bindEvents();
    this.render2D();
    this.animateLoop();
  }

  resetSolvedState() {
    const total = this.size * this.size;
    this.cubeState = {
      U: Array(total).fill("U"),
      R: Array(total).fill("R"),
      F: Array(total).fill("F"),
      D: Array(total).fill("D"),
      L: Array(total).fill("L"),
      B: Array(total).fill("B")
    };
    this.scrambleMoves = [];
    this.rebuild3DMesh();
    this.render2D();
  }

  initBlankInputState() {
    const total = this.size * this.size;
    this.cubeState = {
      U: Array(total).fill("X"),
      R: Array(total).fill("X"),
      F: Array(total).fill("X"),
      D: Array(total).fill("X"),
      L: Array(total).fill("X"),
      B: Array(total).fill("X")
    };
    if (this.size === 3) {
      ["U", "R", "F", "D", "L", "B"].forEach((f) => {
        this.cubeState[f][4] = f;
      });
    }
    this.rebuild3DMesh();
    this.render2D();
  }

  initThreeJS() {
    const container = document.getElementById("canvas3d");
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, container.clientWidth / container.clientHeight, 0.1, 100);
    this.camera.position.set(4.6, 3.8, 5.4);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(this.renderer.domElement);

    const ambient = new THREE.AmbientLight(0xffffff, 0.88);
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.42);
    dirLight.position.set(5, 10, 7);
    this.scene.add(ambient, dirLight);

    this.cubeGroup = new THREE.Group();
    this.scene.add(this.cubeGroup);
    this.stickerMeshes = [];

    // Khung viền neon 3D chỉ rõ mặt đang chỉnh sửa
    const frameGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(2.86, 2.86, 0.12));
    const frameMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, linewidth: 2 });
    this.highlightFrame = new THREE.LineSegments(frameGeo, frameMat);
    this.highlightFrame.visible = false;
    this.cubeGroup.add(this.highlightFrame);

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    let isDragging = false;
    let prevX = 0, prevY = 0, movedDist = 0;

    const dom = this.renderer.domElement;
    dom.addEventListener("pointerdown", (e) => {
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
      movedDist = 0;
    });

    window.addEventListener("pointermove", (e) => {
      if (!isDragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      movedDist += Math.hypot(dx, dy);
      prevX = e.clientX;
      prevY = e.clientY;
      this.cubeGroup.rotation.y += dx * 0.008;
      this.cubeGroup.rotation.x += dy * 0.008;
    });

    window.addEventListener("pointerup", (e) => {
      if (isDragging && movedDist < 6 && this.stage === "INPUT") {
        this.handle3DStickerClick(e);
      }
      isDragging = false;
    });

    window.addEventListener("resize", () => {
      if (!container.clientWidth) return;
      this.camera.aspect = container.clientWidth / container.clientHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(container.clientWidth, container.clientHeight);
    });
  }

  rebuild3DMesh() {
    // Giữ lại highlightFrame, xóa các cubie cũ
    const toRemove = this.cubeGroup.children.filter((c) => c !== this.highlightFrame);
    toRemove.forEach((c) => this.cubeGroup.remove(c));
    this.stickerMeshes = [];

    const N = this.size;
    const cubieSize = 2.7 / N;
    const offset = (N - 1) / 2;
    const coreGeo = new THREE.BoxGeometry(cubieSize * 0.96, cubieSize * 0.96, cubieSize * 0.96);
    const coreMat = new THREE.MeshStandardMaterial({ color: 0x070b14, roughness: 0.6 });
    const stickerGeo = new THREE.PlaneGeometry(cubieSize * 0.84, cubieSize * 0.84);

    const activeFaceKey = this.stage === "INPUT" ? FACE_SEQUENCE[this.currentFaceIdx].key : null;

    for (let x = 0; x < N; x++) {
      for (let y = 0; y < N; y++) {
        for (let z = 0; z < N; z++) {
          if (x > 0 && x < N - 1 && y > 0 && y < N - 1 && z > 0 && z < N - 1) continue;

          const cubie = new THREE.Mesh(coreGeo, coreMat);
          cubie.position.set((x - offset) * cubieSize, (y - offset) * cubieSize, (z - offset) * cubieSize);
          cubie.userData = { gridX: x, gridY: y, gridZ: z };
          this.cubeGroup.add(cubie);

          const faces = [];
          if (y === N - 1) faces.push({ f: "U", idx: z * N + x, rot: [-Math.PI / 2, 0, 0], pos: [0, cubieSize * 0.49, 0] });
          if (y === 0) faces.push({ f: "D", idx: (N - 1 - z) * N + x, rot: [Math.PI / 2, 0, 0], pos: [0, -cubieSize * 0.49, 0] });
          if (z === N - 1) faces.push({ f: "F", idx: (N - 1 - y) * N + x, rot: [0, 0, 0], pos: [0, 0, cubieSize * 0.49] });
          if (z === 0) faces.push({ f: "B", idx: (N - 1 - y) * N + (N - 1 - x), rot: [0, Math.PI, 0], pos: [0, 0, -cubieSize * 0.49] });
          if (x === N - 1) faces.push({ f: "R", idx: (N - 1 - y) * N + (N - 1 - z), rot: [0, Math.PI / 2, 0], pos: [cubieSize * 0.49, 0, 0] });
          if (x === 0) faces.push({ f: "L", idx: (N - 1 - y) * N + z, rot: [0, -Math.PI / 2, 0], pos: [-cubieSize * 0.49, 0, 0] });

          for (const item of faces) {
            const colorCode = this.cubeState[item.f][item.idx];
            const isTarget = !activeFaceKey || item.f === activeFaceKey;
            const mat = new THREE.MeshStandardMaterial({
              color: COLORS_HEX[colorCode],
              roughness: 0.25,
              transparent: !isTarget,
              opacity: isTarget ? 1.0 : 0.32 // Làm mờ 5 mặt còn lại trên 3D để nổi bật mặt đang chỉnh!
            });
            const sticker = new THREE.Mesh(stickerGeo, mat);
            sticker.position.set(...item.pos);
            sticker.rotation.set(...item.rot);
            sticker.userData = { face: item.f, index: item.idx };
            cubie.add(sticker);
            this.stickerMeshes.push(sticker);
          }
        }
      }
    }
  }

  handle3DStickerClick(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.stickerMeshes);
    if (hits.length > 0) {
      const { face, index } = hits[0].object.userData;
      this.paintSticker(face, index);
    }
  }

  paintSticker(face, index) {
    const targetFace = FACE_SEQUENCE[this.currentFaceIdx].key;
    if (face !== targetFace) return;
    if (this.size === 3 && index === 4) return;

    this.cubeState[face][index] = this.selectedColor;
    this.rebuild3DMesh();
    this.render2D();
    this.updateColorCounterUI();
  }

  render2D() {
    const container = document.getElementById("view2d");
    container.innerHTML = "";
    const net = document.createElement("div");
    net.className = "net-2d";

    const layout = [
      null, "U", null, null,
      "L", "F", "R", "B",
      null, "D", null, null
    ];

    const faceLabels = {
      U: "TRÊN (U)", L: "TRÁI (L)", F: "TRƯỚC (F)",
      R: "PHẢI (R)", B: "SAU (B)", D: "DƯỚI (D)"
    };

    const activeFaceKey = this.stage === "INPUT" ? FACE_SEQUENCE[this.currentFaceIdx].key : null;

    layout.forEach((faceKey) => {
      if (!faceKey) {
        net.appendChild(document.createElement("div"));
        return;
      }

      const wrapper = document.createElement("div");
      wrapper.className = "face-box-2d";
      if (activeFaceKey) {
        wrapper.classList.add(faceKey === activeFaceKey ? "active-target" : "dimmed");
      }

      const tag = document.createElement("span");
      tag.className = "face-tag-2d";
      tag.textContent = faceLabels[faceKey];
      wrapper.appendChild(tag);

      const grid = document.createElement("div");
      grid.className = "face-grid-2d";
      grid.style.gridTemplateColumns = `repeat(${this.size}, 1fr)`;

      this.cubeState[faceKey].forEach((c, idx) => {
        const cell = document.createElement("div");
        cell.className = "sticker-2d";
        cell.style.background = COLORS_CSS[c];
        cell.addEventListener("click", () => {
          if (this.stage === "INPUT") this.paintSticker(faceKey, idx);
        });
        grid.appendChild(cell);
      });

      wrapper.appendChild(grid);
      net.appendChild(wrapper);
    });

    container.appendChild(net);
  }

  // Xoay khối 3D + đặt khung viền neon vào đúng mặt đang chỉnh + cập nhật biển báo HUD
  focusCameraOnFace(faceIdx) {
    const info = FACE_SEQUENCE[faceIdx];
    document.getElementById("faceStepBadge").textContent = `Mặt ${faceIdx + 1} / 6`;
    document.getElementById("faceTitle").textContent = info.name;

    // Cập nhật biển báo nổi phía trên màn hình
    const hud = document.getElementById("activeFaceHUD");
    hud.classList.remove("hidden");
    document.getElementById("hudStep").textContent = `MẶT ${faceIdx + 1}/6`;
   document.getElementById("hudOrientation").textContent = getFaceGuide(this.size, faceIdx);
    document.getElementById("hudOrientation").textContent = info.guide;

    // Đặt vị trí khung viền neon 3D ôm sát mặt đang tô
    const frameTransforms = {
      F: { pos: [0, 0, 1.38], rot: [0, 0, 0] },
      B: { pos: [0, 0, -1.38], rot: [0, 0, 0] },
      R: { pos: [1.38, 0, 0], rot: [0, Math.PI / 2, 0] },
      L: { pos: [-1.38, 0, 0], rot: [0, Math.PI / 2, 0] },
      U: { pos: [0, 1.38, 0], rot: [Math.PI / 2, 0, 0] },
      D: { pos: [0, -1.38, 0], rot: [Math.PI / 2, 0, 0] }
    };
    const tf = frameTransforms[info.key];
    this.highlightFrame.visible = true;
    this.highlightFrame.position.set(...tf.pos);
    this.highlightFrame.rotation.set(...tf.rot);

    // Xoay góc nhìn thẳng vào mặt hiện tại (hơi nghiêng nhẹ 12 độ để thấy chiều sâu 3D)
    const targetRotations = {
      F: [0.18, -0.22, 0],
      R: [0.18, -Math.PI / 2 - 0.22, 0],
      B: [0.18, Math.PI - 0.22, 0],
      L: [0.18, Math.PI / 2 - 0.22, 0],
      U: [Math.PI / 2 - 0.15, -0.2, 0],
      D: [-Math.PI / 2 + 0.15, -0.2, 0]
    };
    this.camera.position.set(0, 0, 6.4);
    this.camera.lookAt(0, 0, 0);
    this.cubeGroup.rotation.set(...targetRotations[info.key]);

    this.rebuild3DMesh();
    this.render2D();
    this.updateColorCounterUI();
  }

  updateColorCounterUI() {
    const target = this.size * this.size;
    const counts = { U: 0, R: 0, F: 0, D: 0, L: 0, B: 0 };
    Object.values(this.cubeState).forEach((arr) =>
      arr.forEach((c) => { if (counts[c] !== undefined) counts[c]++; })
    );
    const names = { U: "Trắng", R: "Đỏ", F: "Lá", D: "Vàng", L: "Cam", B: "Dương" };
    document.getElementById("colorCountBar").innerHTML = Object.keys(counts)
      .map((k) => `<span>${names[k]}: <b>${counts[k]}/${target}</b></span>`)
      .join("");
  }

  applyMove(move, animate = true) {
    return new Promise((resolve) => {
      const face = move[0];
      const isPrime = move.endsWith("'");
      const isDouble = move.endsWith("2");
      const turns = isDouble ? 2 : 1;
      const dir = isPrime ? -1 : 1;

      const N = this.size;
      const axisMap = {
        R: ["x", N - 1, -1],
        L: ["x", 0, 1],
        U: ["y", N - 1, -1],
        D: ["y", 0, 1],
        F: ["z", N - 1, -1],
        B: ["z", 0, 1]
      };
      const [axis, layerIdx, axisSign] = axisMap[face];
      const targetAngle = (Math.PI / 2) * turns * dir * axisSign;

      for (let t = 0; t < (isPrime ? 3 : turns); t++) {
        this.rotateStateClockwise(face);
      }

      if (!animate || this.viewMode === "2D") {
        this.rebuild3DMesh();
        this.render2D();
        resolve();
        return;
      }

      this.isAnimatingMove = true;
      const pivot = new THREE.Group();
      this.cubeGroup.add(pivot);

      const gridKey = axis === "x" ? "gridX" : axis === "y" ? "gridY" : "gridZ";
      const layerCubies = this.cubeGroup.children.filter(
        (c) => c !== this.highlightFrame && c.userData && c.userData[gridKey] === layerIdx
      );
      layerCubies.forEach((c) => pivot.add(c));

      const duration = Math.max(120, 420 / this.speedMultiplier);
      const startTime = performance.now();

      const stepAnim = (now) => {
        const progress = Math.min((now - startTime) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        pivot.rotation[axis] = targetAngle * eased;

        if (progress < 1) {
          requestAnimationFrame(stepAnim);
        } else {
          this.cubeGroup.remove(pivot);
          this.isAnimatingMove = false;
          this.rebuild3DMesh();
          this.render2D();
          resolve();
        }
      };
      requestAnimationFrame(stepAnim);
    });
  }

  rotateStateClockwise(face) {
    const N = this.size;
    const oldFace = [...this.cubeState[face]];
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        this.cubeState[face][c * N + (N - 1 - r)] = oldFace[r * N + c];
      }
    }

    const row = (f, r) => Array.from({ length: N }, (_, i) => r * N + i);
    const col = (f, c) => Array.from({ length: N }, (_, i) => i * N + c);

    const adjMap = {
      U: [["B", row("B", 0)], ["R", row("R", 0)], ["F", row("F", 0)], ["L", row("L", 0)]],
      D: [["F", row("F", N - 1)], ["R", row("R", N - 1)], ["B", row("B", N - 1)], ["L", row("L", N - 1)]],
      F: [["U", row("U", N - 1)], ["R", col("R", 0)], ["D", row("D", 0).reverse()], ["L", col("L", N - 1).reverse()]],
      B: [["U", row("U", 0).reverse()], ["L", col("L", 0)], ["D", row("D", N - 1)], ["R", col("R", N - 1).reverse()]],
      R: [["U", col("U", N - 1).reverse()], ["B", col("B", 0)], ["D", col("D", N - 1).reverse()], ["F", col("F", N - 1).reverse()]],
      L: [["U", col("U", 0)], ["F", col("F", 0)], ["D", col("D", 0)], ["B", col("B", N - 1).reverse()]]
    };

    const strip = adjMap[face];
    const saved = strip[3][1].map((idx) => this.cubeState[strip[3][0]][idx]);
    for (let i = 3; i > 0; i--) {
      const [dstF, dstIdx] = strip[i];
      const [srcF, srcIdx] = strip[i - 1];
      dstIdx.forEach((dIdx, k) => {
        this.cubeState[dstF][dIdx] = this.cubeState[srcF][srcIdx[k]];
      });
    }
    strip[0][1].forEach((dIdx, k) => {
      this.cubeState[strip[0][0]][dIdx] = saved[k];
    });
  }

  startSolvingProcess(useScrambleHistory = false) {
    const errEl = document.getElementById("inputErrorMsg");
    errEl.classList.add("hidden");

    const check = RubikSolver.validateState(this.size, this.cubeState);
    if (!check.valid) {
      errEl.textContent = check.msg;
      errEl.classList.remove("hidden");
      return;
    }

    const loading = document.getElementById("loadingOverlay");
    loading.classList.remove("hidden");

    setTimeout(() => {
      try {
        let moves = [];
        if (this.size === 2) moves = RubikSolver.solve2x2(this.cubeState);
        else if (this.size === 3) moves = RubikSolver.solve3x3(this.cubeState);
        else moves = RubikSolver.solve4x4(this.cubeState, useScrambleHistory ? this.scrambleMoves : []);

        this.solutionMoves = moves;
        this.currentStep = 0;
        this.isPlaying = false;

        loading.classList.add("hidden");
        this.enterSolveStage();
      } catch (err) {
        loading.classList.add("hidden");
        errEl.textContent = "Không tìm thấy lời giải hợp lệ. Hãy kiểm tra lại màu sắc các mặt!";
        errEl.classList.remove("hidden");
      }
    }, 850);
  }

  enterSolveStage() {
    this.stage = "SOLVE";
    this.highlightFrame.visible = false;
    document.getElementById("activeFaceHUD").classList.add("hidden");

    this.camera.position.set(4.6, 3.8, 5.4);
    this.camera.lookAt(0, 0, 0);
    this.cubeGroup.rotation.set(0, 0, 0);

    this.rebuild3DMesh();
    this.render2D();

    document.getElementById("stageHome").classList.add("hidden");
    document.getElementById("stageInput").classList.add("hidden");
    document.getElementById("stageSolveInfo").classList.remove("hidden");
    document.getElementById("solutionBar").classList.remove("hidden");

    this.renderFormulaStrip();
    if (this.solutionMoves.length === 0) this.showDoneModal();
  }

  renderFormulaStrip() {
    const strip = document.getElementById("formulaStrip");
    document.getElementById("stepCounterText").textContent = `Bước ${this.currentStep} / ${this.solutionMoves.length}`;

    if (this.solutionMoves.length === 0) {
      strip.innerHTML = `<span class="move-chip active">Khối Rubik đã giải sẵn!</span>`;
      return;
    }

    strip.innerHTML = this.solutionMoves
      .map((m, i) => {
        let cls = "move-chip";
        if (i < this.currentStep) cls += " done";
        else if (i === this.currentStep) cls += " active";
        return `<span class="${cls}">${m}</span>`;
      })
      .join("");

    const activeEl = strip.querySelector(".move-chip.active");
    if (activeEl) activeEl.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }

  // Chạy tự động từng bước giải (chống gọi trùng vòng lặp, dừng ngay khi bấm Dừng)
  async playLoop() {
    if (this._loopRunning) return;
    this._loopRunning = true;

    try {
      while (this.isPlaying && this.currentStep < this.solutionMoves.length) {
        const move = this.solutionMoves[this.currentStep];
        await this.applyMove(move, true);
        if (!this.isPlaying) break;

        this.currentStep++;
        this.renderFormulaStrip();

        // Chờ ngắn giữa các bước nhưng ngắt ngay lập tức nếu người dùng bấm Dừng
        const pauseMs = Math.max(40, 140 / this.speedMultiplier);
        const stepWait = 20;
        let waited = 0;
        while (this.isPlaying && waited < pauseMs) {
          await new Promise((r) => setTimeout(r, stepWait));
          waited += stepWait;
        }
      }
    } finally {
      this._loopRunning = false;
      if (this.currentStep >= this.solutionMoves.length) {
        this.isPlaying = false;
        document.getElementById("btnPlayPause").textContent = "▶ Bắt đầu chạy";
        this.showDoneModal();
      } else if (!this.isPlaying) {
        document.getElementById("btnPlayPause").textContent = "▶ Bắt đầu chạy";
      }
    }
  }
  showDoneModal() {
    document.getElementById("doneSummary").textContent =
      `Hoàn thành khối ${this.size}×${this.size} trong ${this.solutionMoves.length} bước.`;
    document.getElementById("doneModal").classList.remove("hidden");
  }

  bindEvents() {
    document.querySelectorAll(".size-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (this.isAnimatingMove) return;
        document.querySelectorAll(".size-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.size = Number(btn.dataset.size);
        this.backToHome();
      });
    });

    const btn3D = document.getElementById("btnView3D");
    const btn2D = document.getElementById("btnView2D");
    btn3D.addEventListener("click", () => {
      this.viewMode = "3D";
      btn3D.classList.add("active");
      btn2D.classList.remove("active");
      document.getElementById("canvas3d").classList.add("active");
      document.getElementById("view2d").classList.remove("active");
    });
    btn2D.addEventListener("click", () => {
      this.viewMode = "2D";
      btn2D.classList.add("active");
      btn3D.classList.remove("active");
      document.getElementById("view2d").classList.add("active");
      document.getElementById("canvas3d").classList.remove("active");
    });

    document.getElementById("btnStartInput").addEventListener("click", () => {
      this.stage = "INPUT";
      this.currentFaceIdx = 0;
      this.initBlankInputState();
      document.getElementById("stageHome").classList.add("hidden");
      document.getElementById("stageInput").classList.remove("hidden");
      document.getElementById("inputErrorMsg").classList.add("hidden");
      this.focusCameraOnFace(0);
    });

    document.getElementById("btnDemoScramble").addEventListener("click", async () => {
      this.resetSolvedState();
      const faces = ["U", "R", "F", "D", "L", "B"];
      const mods = ["", "'", "2"];
      const len = this.size === 2 ? 9 : this.size === 3 ? 16 : 20;
      this.scrambleMoves = [];
      let lastF = "";

      for (let i = 0; i < len; i++) {
        let f;
        do { f = faces[Math.floor(Math.random() * faces.length)]; } while (f === lastF);
        lastF = f;
        const m = f + mods[Math.floor(Math.random() * mods.length)];
        this.scrambleMoves.push(m);
        await this.applyMove(m, false);
      }
      this.startSolvingProcess(true);
    });

    document.querySelectorAll(".swatch").forEach((sw) => {
      sw.addEventListener("click", () => {
        document.querySelectorAll(".swatch").forEach((s) => s.classList.remove("active"));
        sw.classList.add("active");
        this.selectedColor = sw.dataset.color;
      });
    });

    document.getElementById("btnNextFace").addEventListener("click", () => {
      const faceKey = FACE_SEQUENCE[this.currentFaceIdx].key;
      const errEl = document.getElementById("inputErrorMsg");
      if (this.cubeState[faceKey].includes("X")) {
        errEl.textContent = "Mặt này vẫn còn ô trống chưa tô màu!";
        errEl.classList.remove("hidden");
        return;
      }
      errEl.classList.add("hidden");

      if (this.currentFaceIdx < 5) {
        this.currentFaceIdx++;
        this.focusCameraOnFace(this.currentFaceIdx);
      } else {
        this.startSolvingProcess(false);
      }
    });

    document.getElementById("btnPrevFace").addEventListener("click", () => {
      if (this.currentFaceIdx > 0) {
        this.currentFaceIdx--;
        this.focusCameraOnFace(this.currentFaceIdx);
      }
    });

    document.getElementById("btnCancelInput").addEventListener("click", () => this.backToHome());
    document.getElementById("btnBackToHome").addEventListener("click", () => this.backToHome());
    document.getElementById("btnNewCube").addEventListener("click", () => {
      document.getElementById("doneModal").classList.add("hidden");
      this.backToHome();
    });

    document.getElementById("btnReplay").addEventListener("click", async () => {
      document.getElementById("doneModal").classList.add("hidden");
      while (this.currentStep > 0) {
        this.currentStep--;
        await this.applyMove(RubikSolver.invertMove(this.solutionMoves[this.currentStep]), false);
      }
      this.renderFormulaStrip();
    });

    const btnPlayPause = document.getElementById("btnPlayPause");
    const syncPlayBtn = () => {
      btnPlayPause.textContent = this.isPlaying ? "⏸ Tạm dừng" : "▶ Bắt đầu chạy";
    };

    btnPlayPause.addEventListener("click", () => {
      if (this.currentStep >= this.solutionMoves.length && this.solutionMoves.length > 0) return;
      this.isPlaying = !this.isPlaying;
      syncPlayBtn();
      if (this.isPlaying) {
        this.playLoop();
      }
    });

    // Nút Lùi bước: tự tạm dừng nếu đang chạy, đợi xong 1 nhịp xoay rồi lùi 1 bước
    document.getElementById("btnStepBack").addEventListener("click", async () => {
      this.isPlaying = false;
      syncPlayBtn();
      while (this.isAnimatingMove) {
        await new Promise((r) => setTimeout(r, 20));
      }
      if (this.currentStep <= 0) return;
      this.currentStep--;
      const undoMove = RubikSolver.invertMove(this.solutionMoves[this.currentStep]);
      await this.applyMove(undoMove, true);
      this.renderFormulaStrip();
    });

    // Nút Tiến bước: tự tạm dừng nếu đang chạy, đợi xong 1 nhịp xoay rồi tiến 1 bước
    document.getElementById("btnStepForward").addEventListener("click", async () => {
      this.isPlaying = false;
      syncPlayBtn();
      while (this.isAnimatingMove) {
        await new Promise((r) => setTimeout(r, 20));
      }
      if (this.currentStep >= this.solutionMoves.length) return;
      const move = this.solutionMoves[this.currentStep];
      await this.applyMove(move, true);
      this.currentStep++;
      this.renderFormulaStrip();
      if (this.currentStep >= this.solutionMoves.length) {
        this.showDoneModal();
      }
    });

    const speedSlider = document.getElementById("speedSlider");
    speedSlider.addEventListener("input", () => {
      this.speedMultiplier = parseFloat(speedSlider.value);
      document.getElementById("speedValue").textContent = `${this.speedMultiplier.toFixed(1)}x`;
    });
  }

  backToHome() {
    this.isPlaying = false;
    this.stage = "HOME";
    this.highlightFrame.visible = false;
    document.getElementById("activeFaceHUD").classList.add("hidden");
    document.getElementById("btnPlayPause").textContent = "▶ Bắt đầu chạy";
    document.getElementById("stageHome").classList.remove("hidden");
    document.getElementById("stageInput").classList.add("hidden");
    document.getElementById("stageSolveInfo").classList.add("hidden");
    document.getElementById("solutionBar").classList.add("hidden");
    document.getElementById("doneModal").classList.add("hidden");
    this.camera.position.set(4.6, 3.8, 5.4);
    this.camera.lookAt(0, 0, 0);
    this.resetSolvedState();
  }

  animateLoop() {
    requestAnimationFrame(() => this.animateLoop());
    if (this.stage === "HOME" && this.viewMode === "3D") {
      this.cubeGroup.rotation.y += 0.004;
    }
    this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener("DOMContentLoaded", () => {
  new RubikApp();
});