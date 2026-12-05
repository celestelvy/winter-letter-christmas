import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { PhotoWall } from '../src/scene/PhotoWall.js';

test('square photographs orbit visibly in tree and galaxy modes, focus, and fit a phone camera', () => {
  const previousDocument = globalThis.document;
  const previousImage = globalThis.Image;
  globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, strokeRect() {} }) }) };
  globalThis.Image = class { set src(value) { this.source = value; } };
  const wall = new PhotoWall(null);
  try {
    const camera = new THREE.PerspectiveCamera(47, 0.7, 0.1, 180);
    camera.position.set(0, 10, -17);
    camera.lookAt(0, 5, 0);
    camera.updateMatrixWorld();
    for (let i = 0; i < 8; i++) wall.addPhoto({ id: `photo-${i}`, dataUrl: 'data:image/png;base64,' });
    const settle = (mode, morph, focusedId = null) => {
      for (let frame = 0; frame < 120; frame++) wall.update(1 / 60, frame / 60, camera, mode, focusedId, morph, 1);
      wall.group.updateMatrixWorld(true);
    };
    settle('TREE', 0);
    assert.equal(wall.shouldRender(), true);
    assert.equal(wall.getRaycastTargets().length, 8);
    for (const item of wall.items) {
      const { width, height } = item.photoMesh.geometry.parameters;
      assert.equal(width, height);
      assert.equal(item.photoMesh.geometry.type, 'PlaneGeometry');
      assert.ok(item.currentOpacity > 0.9);
      const projected = item.cardGroup.position.clone().project(camera);
      assert.ok(Math.abs(projected.x) <= 0.75, 'photo stays within phone horizontal bounds');
      assert.ok(Math.abs(projected.y) <= 0.73, 'photo stays within phone vertical bounds');
    }
    const treePosition = wall.items[0].cardGroup.position.clone();
    settle('SCATTER', 1);
    assert.ok(treePosition.distanceTo(wall.items[0].cardGroup.position) > 1, 'galaxy mode changes the orbit');
    assert.ok(wall.items.every((item) => item.cardGroup.visible && item.currentOpacity > 0.9));
    settle('FOCUS', 0, 'photo-0');
    assert.ok(wall.items[0].currentOpacity > 0.99);
    assert.ok(wall.items[1].currentOpacity < 0.3);
    settle('TREE', 0);
    assert.ok(wall.items.every((item) => item.currentOpacity > 0.9));
    wall.removePhoto('photo-0');
    assert.equal(wall.items.length, 7);
    wall.clear();
    assert.equal(wall.shouldRender(), false);
  } finally {
    wall.dispose();
    globalThis.document = previousDocument;
    globalThis.Image = previousImage;
  }
});
