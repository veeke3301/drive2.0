const ridgeImages={};
function ridgeTexture(name){
  const image=ridgeImages[name];
  if(!image)return null;
  const texture=new M0(image);
  texture.wrapS=texture.wrapT=an;texture.colorSpace=kn;
  texture.anisotropy=4;texture.needsUpdate=true;
  return texture;
}
