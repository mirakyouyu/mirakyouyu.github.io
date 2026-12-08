// シーンのメモリ解放。共有キャッシュ(userData.shared)は消さない。
export function disposeScene(root) {
  if (!root) return;
  root.userData._disposed = true;
  root.traverse((o) => {
    if (o.geometry && !o.geometry.userData?.shared) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      if (m.userData?.shared) continue;
      for (const k in m) { const v = m[k]; if (v && v.isTexture && !v.userData?.shared) v.dispose(); }
      m.dispose();
    }
    if (o.isInstancedMesh) o.dispose();
  });
}
export const markShared = (x) => { x.userData = x.userData || {}; x.userData.shared = true; return x; };
