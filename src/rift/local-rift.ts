import { Box3, Group, Material, Mesh, Object3D, Texture, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { LoadingManager } from 'three';

/** Preview a self-contained file in this tab, without uploading or resolving external URLs. */
export async function readLocalRift(file: File): Promise<Group> {
 if(file.size < 20||file.size>160*1024*1024)throw new Error('请选择不超过 160 MB 的自包含 GLB');
 const bytes=await file.arrayBuffer();
 const view=new DataView(bytes);
 if(view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2
    ||view.getUint32(8,true)!==bytes.byteLength||view.getUint32(16,true)!==0x4e4f534a
    ||20+view.getUint32(12,true)>bytes.byteLength)throw new Error('这不是可预览的 GLB 2.0');
 const jsonLength=view.getUint32(12,true);
 const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,jsonLength))) as Record<string,unknown>;
 for(const key of ['images','buffers']){
  const items=meta[key];
  if(Array.isArray(items) && items.some((v:unknown)=>!!v&&typeof v==='object'&&'uri' in v
    &&(typeof v.uri!=='string'||!v.uri.startsWith('data:'))))throw new Error('请将模型和贴图打包在同一个 GLB 内');
 }
 if(Array.isArray(meta.extensionsRequired)&&meta.extensionsRequired.some(x=>['KHR_draco_mesh_compression','EXT_meshopt_compression','KHR_texture_basisu'].includes(x as string)))throw new Error('请导出未使用 Draco、Meshopt、KTX2 压缩的自包含 GLB');
 const manager=new LoadingManager();
 manager.setURLModifier(url=>url.startsWith('blob:')||url.startsWith('data:')?url:'data:application/octet-stream,');
 const model=(await new GLTFLoader(manager).parseAsync(bytes,'')).scene;
 const bounds=new Box3().setFromObject(model),size=bounds.getSize(new Vector3());
 if(!Number.isFinite(size.x+size.y+size.z)||Math.max(size.x,size.z)<1e-4){
  disposeLocalRift(model);throw new Error('GLB 没有可显示的地图网格');
 }
 const group=new Group(),factor=1024/Math.max(size.x,size.z),center=bounds.getCenter(new Vector3());
 group.add(model);
 model.position.sub(new Vector3(center.x,bounds.min.y,center.z));
 group.scale.setScalar(factor);
 return group;
}
export function disposeLocalRift(root: Object3D) {
 const mats=new Set<Material>(), textures=new Set<Texture>();
 root.traverse(o=>{
  if(!(o instanceof Mesh))return;
  o.geometry?.dispose();
  (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>mats.add(m));
 });
 for(const m of mats){
  for(const t of Object.values(m))if(t instanceof Texture)textures.add(t);
  m.dispose();
 }
 for(const t of textures)t.dispose();
}
