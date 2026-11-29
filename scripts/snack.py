"""Generate the flat editable SDK 54 project while retaining the original Snack storage key."""
import json
import re
import shutil
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "Snack"
DEST.mkdir(exist_ok=True)

def flat(module):
    rel = module.relative_to(ROOT)
    if rel == Path("App.js"):
        return "MyoQuest11.js"
    return "mq11_" + "_".join(rel.with_suffix("").parts[1:]) + ".js"

for source in [ROOT / "App.js", *sorted((ROOT / "src").rglob("*.js"))]:
    if source.name in ("history.native.js", "history.web.js", "export.native.js", "export.web.js"):
        continue
    def replace(match):
        spec = match[2]
        if not spec.startswith("."):
            return match[0]
        target = (source.parent / spec).resolve().with_suffix(".js")
        return match[1] + "./" + flat(target)[:-3] + match[3]
    code = re.sub(r"(from\s*['\"])([^'\"]+)(['\"])", replace, source.read_text())
    for tone in ('rep','miss','finish'):
        code=code.replace('../../assets/'+tone+'.wav', './mq11_'+tone+'.wav')
    (DEST / flat(source)).write_text(code)

(DEST / "App.js").write_text("export { default } from './MyoQuest11';\n")
(DEST / "mq11_data_history.js").write_text("""import AsyncStorage from '@react-native-async-storage/async-storage';
const key = 'myoquest-snack:sessions:v1';
export async function readText(custom) { return (await AsyncStorage.getItem(custom || key)) ?? (custom ? null : '[]'); }
export async function writeText(text,custom) { await AsyncStorage.setItem(custom || key, text); }
""")
# Keep the browser download and iOS share implementations in step with standalone.
web = (ROOT / 'src/data/export.web.js').read_text().split('export async function deliver')[1]
native = (ROOT / 'src/data/export.native.js').read_text().split('export async function deliver')[1]
(DEST / 'mq11_data_export.js').write_text(
    "import { Platform, Share } from 'react-native';\n"
    "import { File, Paths } from 'expo-file-system';\n"
    "export const exportAvailable = ['web','ios'].includes(Platform.OS);\n"
    + "async function webDeliver" + web + "async function iosDeliver" + native
    + "export const deliver = Platform.OS === 'web' ? webDeliver : iosDeliver;\n"
)
(DEST / "package.json").write_text(json.dumps({"dependencies":{
    "react-native-svg":"15.12.1","@react-native-async-storage/async-storage":"2.2.0",
    "react-native-safe-area-context":"~5.6.0","expo-haptics":"~15.0.8","expo-audio":"~1.1.1","expo-asset":"~12.0.14","expo-file-system":"~19.0.21"
}}, indent=2)+"\n")
for tone in ('rep','miss','finish'):
    shutil.copyfile(ROOT/'assets'/(tone+'.wav'),DEST/('mq11_'+tone+'.wav'))
for file in DEST.glob("*.js"):
    for dep in re.findall(r"from\s*['\"](\./[^'\"]+)['\"]", file.read_text()):
        assert (DEST / (dep+".js")).is_file(), (file.name,dep)
