import {Platform,Share} from 'react-native';
import {File,Paths} from 'expo-file-system';
export const exportAvailable = Platform.OS==='ios';
export async function deliver(name,body) {
  const file=new File(Paths.cache,name);
  file.create({overwrite:true});
  try {file.write(body);await Share.share({url:file.uri});}
  finally {if(file.exists) file.delete();}
}
