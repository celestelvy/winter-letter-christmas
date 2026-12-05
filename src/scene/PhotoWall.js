import * as THREE from 'three';
import { helixPoint } from './TreeParticles.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const GOLDEN_ANGLE = 2.399963229728653;

/**
 * 3D 照片挂件墙：
 * - 运行在独立的 post-composite photoScene 中，材质 toneMapped = false，
 *   不受粒子 Bloom 泛光与色调映射影响，色彩真实通透。
 * - 当无可见照片时完全跳过渲染，零性能损耗。
 */
export class PhotoWall {
  constructor(renderer) {
    this.renderer = renderer;
    this.group = new THREE.Group();
    this.items = [];
    this.visible = true;
    this.anyOpacityVisible = false;
    this.themeAccent = new THREE.Color('#f9dda0');

    this._tmpVec = new THREE.Vector3();
    this._camDir = new THREE.Vector3();
    this._targetPos = new THREE.Vector3();
    this._targetQuat = new THREE.Quaternion();
    this._lookDummy = new THREE.Object3D();
    this._projVec = new THREE.Vector3();
    this._worldPos = new THREE.Vector3();

    this.photoSize = 1.08;
    this.frameSize = 1.24;
    this.sharedPhotoGeom = new THREE.PlaneGeometry(this.photoSize, this.photoSize);
    this.sharedFrameGeom = new THREE.PlaneGeometry(this.frameSize, this.frameSize);
    this.sharedFrameTex = this._createSquareFrameTexture();
    this._sortList = [];
  }

  hasVisiblePhotos() {
    return this.visible && this.items.length > 0;
  }

  shouldRender() {
    return this.hasVisiblePhotos() && this.anyOpacityVisible;
  }

  setVisible(val) {
    this.visible = Boolean(val);
    if (!this.visible) {
      this.anyOpacityVisible = false;
      this.group.visible = false;
    }
  }

  setThemeAccent(hexColor) {
    this.themeAccent.set(hexColor);
    const ringTint = new THREE.Color('#ffffff').lerp(this.themeAccent, 0.15);
    for (const item of this.items) {
      item.frameMat.color.copy(ringTint);
    }
  }

  _createSquareFrameTexture() {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.shadowColor = 'rgba(0, 0, 0, 0.38)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#e7e6cf';
    ctx.fillRect(12, 12, 488, 488);
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = '#c3b68a';
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 14, 484, 484);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.anisotropy = Math.min(8, this.renderer?.capabilities?.getMaxAnisotropy?.() || 4);
    return texture;
  }

  getRaycastTargets() {
    return this.items.filter((it) => it.cardGroup.visible).map((it) => it.photoMesh);
  }

  getItemWorldPosition(id, out = new THREE.Vector3()) {
    const item = this.items.find((it) => it.id === id);
    if (item) {
      item.cardGroup.getWorldPosition(out);
    } else {
      out.set(0, 4.5, 0);
    }
    return out;
  }

  addPhoto({ id, dataUrl }) {
    if (this.items.some((it) => it.id === id)) return;

    const cardGroup = new THREE.Group();
    cardGroup.scale.setScalar(0.001);
    cardGroup.visible = false;

    const tex = new THREE.Texture();
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = Math.min(8, this.renderer?.capabilities?.getMaxAnisotropy?.() || 4);

    // 居中裁剪为正方形画布，确保不同宽高比照片都能填满方形相框
    const img = new Image();
    if (/^https?:\/\//i.test(dataUrl)) img.crossOrigin = 'anonymous';
    img.onload = () => {
      const side = Math.min(img.width, img.height);
      const sx = (img.width - side) * 0.5;
      const sy = (img.height - side) * 0.5;
      const outSize = Math.min(768, side);
      const sq = document.createElement('canvas');
      sq.width = outSize;
      sq.height = outSize;
      const sctx = sq.getContext('2d', { colorSpace: 'srgb' }) || sq.getContext('2d');
      if (sctx) {
        sctx.imageSmoothingEnabled = true;
        sctx.imageSmoothingQuality = 'high';
        sctx.drawImage(img, sx, sy, side, side, 0, 0, outSize, outSize);
        tex.image = sq;
      } else {
        tex.image = img;
      }
      tex.needsUpdate = true;
    };
    img.src = dataUrl;

    const photoMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 1,
      toneMapped: false,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
    });
    const photoMesh = new THREE.Mesh(this.sharedPhotoGeom, photoMat);
    photoMesh.userData.photoId = id;
    photoMesh.position.z = 0.004;

    const ringTint = new THREE.Color('#ffffff').lerp(this.themeAccent, 0.15);
    const frameMat = new THREE.MeshBasicMaterial({
      map: this.sharedFrameTex,
      color: ringTint,
      transparent: true,
      opacity: 1,
      toneMapped: false,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
    });
    const frameMesh = new THREE.Mesh(this.sharedFrameGeom, frameMat);

    cardGroup.add(frameMesh);
    cardGroup.add(photoMesh);
    this.group.add(cardGroup);

    const seed = (this.items.length * 1.618 + 0.37) % 1;
    this.items.push({
      id,
      dataUrl,
      cardW: this.frameSize,
      cardH: this.frameSize,
      cardGroup,
      frameMesh,
      photoMesh,
      photoMat,
      frameMat,
      tex,
      focusTex: null,
      focusLoading: false,
      disposed: false,
      treeBase: new THREE.Vector3(),
      scatterBase: new THREE.Vector3(),
      phase: seed * Math.PI * 2,
      focusTilt: 0,
      currentOpacity: 0,
      sortDistSq: 0,
    });

    this._relayout();
  }

  removePhoto(id) {
    const idx = this.items.findIndex((it) => it.id === id);
    if (idx === -1) return;
    const [item] = this.items.splice(idx, 1);
    this._disposeItem(item);
    this._relayout();
  }

  clear() {
    for (const item of this.items) {
      this._disposeItem(item);
    }
    this.items = [];
  }

  _disposeItem(item) {
    item.disposed = true;
    this.group.remove(item.cardGroup);
    item.tex.dispose();
    item.focusTex?.dispose();
    item.photoMat.dispose();
    item.frameMat.dispose();
  }

  _relayout() {
    const total = this.items.length;
    if (!total) return;

    for (let i = 0; i < total; i++) {
      const item = this.items[i];
      // 树形挂件布局：沿树冠外侧螺旋环绕，避开底座与顶星
      const t = total === 1 ? 0.44 : 0.16 + (i / (total - 1)) * 0.62;
      const [r0, , y0] = helixPoint(t);
      const r = r0 * 1.15 + 1.0;
      const a = i * GOLDEN_ANGLE + 0.5;
      item.treeBase.set(r * Math.cos(a), y0, r * Math.sin(a));

      // 星云态画廊环布局
      const sa = (i / total) * Math.PI * 2 + 0.4;
      const sr = 6.8 + (i % 3) * 1.5;
      const sy = 2.2 + ((i * 0.618) % 1) * 5.0;
      item.scatterBase.set(sr * Math.cos(sa), sy, sr * Math.sin(sa));
    }
  }

  pickNearestToScreenPoint(camera, ndcX = 0, ndcY = 0, excludeId = null, maxDist = Infinity) {
    if (!this.items.length) return null;
    let bestId = null;
    let bestDist = Infinity;

    for (const item of this.items) {
      if (this.items.length > 1 && item.id === excludeId) continue;
      item.cardGroup.getWorldPosition(this._worldPos);
      this._projVec.copy(this._worldPos).project(camera);
      // 过滤相机背面的点
      if (this._projVec.z > 1) continue;
      const d = Math.hypot(this._projVec.x - ndcX, this._projVec.y - ndcY);
      if (d <= maxDist && d < bestDist) {
        bestDist = d;
        bestId = item.id;
      }
    }
    return bestId || (Number.isFinite(maxDist) ? null : this.items[0].id);
  }

  update(dt, elapsed, camera, mode, focusedId, scatterFactor, introProgress, hoveredId = null) {
    if (!this.hasVisiblePhotos()) return;

    const introReveal = smoothstep(0.68, 0.96, introProgress);
    if (introReveal <= 0.001) {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;

    const morph = smoothstep(0.0, 1.0, scatterFactor);

    const spinTree = elapsed * 0.065;
    const cosT = Math.cos(spinTree);
    const sinT = Math.sin(spinTree);
    const spinScatter = elapsed * 0.025;
    const cosS = Math.cos(spinScatter);
    const sinS = Math.sin(spinScatter);

    camera.getWorldDirection(this._camDir);
    const fovRad = (camera.fov * Math.PI) / 180;
    const tanHalfFov = Math.tan(fovRad * 0.5);
    let maxOpacity = 0;
    this._sortList.length = 0;

    for (const item of this.items) {
      const isFocused = mode === 'FOCUS' && item.id === focusedId;
      item.isFocused = isFocused;
      if (isFocused && !item.focusTex && !item.focusLoading) this._loadFocusTexture(item);
      if (!isFocused && item.focusTex) {
        item.photoMat.map = item.tex;
        item.photoMat.needsUpdate = true;
        item.focusTex.dispose();
        item.focusTex = null;
      }
      let targetScale = 1.0;
      let targetOpacity = 0.0;

      if (isFocused) {
        // 聚焦照片尺寸调整为原来的 80%（约占屏幕 51% 高度 / 59% 宽度）
        const fitW = (item.cardW * 0.5) / (0.59 * tanHalfFov * Math.max(0.55, camera.aspect));
        const fitH = (item.cardH * 0.5) / (0.51 * tanHalfFov);
        const focusDist = clamp(Math.max(fitW, fitH), 1.65, 5.8);

        this._targetPos.copy(camera.position).addScaledVector(this._camDir, focusDist);
        this._lookDummy.position.copy(this._targetPos);
        this._lookDummy.lookAt(camera.position);
        this._lookDummy.rotateZ(item.focusTilt);
        this._targetQuat.copy(this._lookDummy.quaternion);
        targetScale = 1.0;
        targetOpacity = 1.0;
      } else {
        const tx = item.treeBase.x * cosT - item.treeBase.z * sinT;
        const tz = item.treeBase.x * sinT + item.treeBase.z * cosT;
        const ty = item.treeBase.y + Math.sin(elapsed * 1.1 + item.phase) * 0.06;

        const sx = item.scatterBase.x * cosS - item.scatterBase.z * sinS;
        const sz = item.scatterBase.x * sinS + item.scatterBase.z * cosS;
        const sy = item.scatterBase.y + Math.sin(elapsed * 0.8 + item.phase) * 0.16;

        this._targetPos.set(
          tx + (sx - tx) * morph,
          ty + (sy - ty) * morph,
          tz + (sz - tz) * morph
        );

        this._lookDummy.position.copy(this._targetPos);
        this._lookDummy.lookAt(camera.position);
        this._targetQuat.copy(this._lookDummy.quaternion);

        // Both forms keep the square photographs visible while their orbits morph.
        const isHovered = item.id === hoveredId;
        targetScale = (0.92 + 0.23 * morph) * introReveal * (isHovered ? 1.12 : 1);
        targetOpacity = (mode === 'FOCUS' ? 0.24 : (isHovered ? 1 : 0.94)) * introReveal;

        // Keep orbiting cards inside narrow phone viewports without changing perspective.
        this._projVec.copy(this._targetPos).project(camera);
        if (this._projVec.z >= -1 && this._projVec.z <= 1) {
          const edgeX = camera.aspect < 0.85 ? 0.74 : 0.88;
          this._projVec.x = clamp(this._projVec.x, -edgeX, edgeX);
          this._projVec.y = clamp(this._projVec.y, -0.72, 0.72);
          this._targetPos.copy(this._projVec.unproject(camera));
        }
      }

      const posSpeed = 1 - Math.exp(-dt * (isFocused ? 9.5 : 5.5));
      item.cardGroup.position.lerp(this._targetPos, posSpeed);
      item.cardGroup.quaternion.slerp(this._targetQuat, posSpeed);

      const curScale = item.cardGroup.scale.x;
      const nextScale = curScale + (targetScale - curScale) * posSpeed;
      item.cardGroup.scale.setScalar(nextScale);

      item.currentOpacity += (targetOpacity - item.currentOpacity) * (1 - Math.exp(-dt * 8));
      if (targetOpacity === 0 && item.currentOpacity < 0.004) {
        item.currentOpacity = 0;
      }

      const visibleCard = item.currentOpacity > 0.004;
      item.cardGroup.visible = visibleCard;
      if (visibleCard) {
        item.photoMat.opacity = item.currentOpacity;
        item.frameMat.opacity = item.currentOpacity * 0.96;
        item.sortDistSq = isFocused ? -1 : camera.position.distanceToSquared(item.cardGroup.position);
        this._sortList.push(item);
        maxOpacity = Math.max(maxOpacity, item.currentOpacity);
      }
    }

    // 严格由远到近排序渲染，彻底消除前后照片重叠穿插与方形透明边界遮挡
    if (this._sortList.length > 0) {
      this._sortList.sort((a, b) => b.sortDistSq - a.sortDistSq);
      for (let i = 0; i < this._sortList.length; i++) {
        const it = this._sortList[i];
        it.frameMesh.renderOrder = i * 2;
        it.photoMesh.renderOrder = i * 2 + 1;
      }
    }

    this.anyOpacityVisible = maxOpacity > 0.004;
    this.group.visible = this.anyOpacityVisible;
  }

  dispose() {
    this.clear();
    this.sharedPhotoGeom.dispose();
    this.sharedFrameGeom.dispose();
    this.sharedFrameTex.dispose();
  }

  _loadFocusTexture(item) {
    item.focusLoading = true;
    const image = new Image();
    if (/^https?:\/\//i.test(item.dataUrl)) image.crossOrigin = 'anonymous';
    image.onload = () => {
      item.focusLoading = false;
      if (item.disposed || !item.isFocused) return;
      const side = Math.min(image.naturalWidth, image.naturalHeight);
      const size = Math.min(2048, side, this.renderer?.capabilities?.maxTextureSize || 2048);
      const canvas = document.createElement('canvas'); canvas.width = size; canvas.height = size;
      const ctx = canvas.getContext('2d', { colorSpace: 'srgb' });
      if (!ctx) return;
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, size, size);
      const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.anisotropy = Math.min(8, this.renderer?.capabilities?.getMaxAnisotropy?.() || 4);
      item.focusTex = texture; item.photoMat.map = texture; item.photoMat.needsUpdate = true;
    };
    image.onerror = () => { item.focusLoading = false; };
    image.src = item.dataUrl;
  }
}
