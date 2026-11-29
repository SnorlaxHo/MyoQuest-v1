import { Platform, Share } from 'react-native';
import { File, Paths } from 'expo-file-system';
export const exportAvailable = ['web','ios'].includes(Platform.OS);
async function webDeliver(name,body,type) {
  const url=URL.createObjectURL(new Blob([body],{type}));
  try {
    const a=document.createElement('a');
    a.href=url;a.download=name;document.body.appendChild(a);
    try {a.click();} finally {a.remove();}
  } finally {setTimeout(()=>URL.revokeObjectURL(url),30000);}
}
async function iosDeliver(name,body) {
  const file=new File(Paths.cache,name);
  file.create({overwrite:true});
  try {file.write(body);await Share.share({url:file.uri});}
  finally {if(file.exists) file.delete();}
}
export const deliver = Platform.OS === 'web' ? webDeliver : iosDeliver;
