// 我们的小窝 · Scriptable。首次请在 App 内点 ▶，以后由 iOS 调度。
// 安装票据只可兑换一次。长期只读凭据存入 iPhone 钥匙串。
const home = '__CAPP_ORIGIN__';
const ticket = '__CAPP_TICKET__';
const identity = 'capp.widget.' + ticket.slice(0, 16);
const fm = FileManager.local();
const snapshot = fm.joinPath(fm.libraryDirectory(), identity + '.json');
const labels = {idle:'空闲中', work:'正在工作', game:'正在玩游戏', calligraphy:'正在写字', school:'上学路上',
  sleep:'睡得正香', eat:'正在吃饭', bath:'正在洗澡', toilet:'在上厕所', cook:'正在做饭',
  outing:'和朋友出去玩', hotpot:'正在吃火锅', lesson:'正在上课'};
const small = config.widgetFamily === 'small';
const w = new ListWidget();
w.setPadding(10, 12, 10, 12);
w.backgroundColor = new Color('#FFF8EE');
w.url = home + '/?app=1';
const ink = '#563F35';
const muted = '#88594D';
let expired = false;

function request(path) {
  const req = new Request(home + path);
  req.timeoutInterval = 6;
  req.onRedirect = () => null;
  return req;
}
async function api(pair, token) {
  const req = request(pair ? '/api/widget/pair' : '/api/widget');
  req.method = pair ? 'POST' : 'GET';
  req.headers = {Authorization:(pair ? 'WidgetPair ' : 'Widget ') + token};
  const raw = await req.loadString();
  if (req.response.statusCode === 401) expired = true;
  if (req.response.statusCode !== 200) throw Error('连接失败');
  return JSON.parse(raw);
}
async function load() {
  if (!Keychain.contains(identity)) {
    const result = await api(true, ticket);
    if (!result.key) throw Error('配对失败');
    Keychain.set(identity, result.key);
  }
  const pair = await api(false, Keychain.get(identity));
  pair.synced = Date.now();
  fm.writeString(snapshot, JSON.stringify(pair));
  return pair;
}
async function portrait(pose) {
  if (!/^[a-z]+-[a-z]+$/.test(pose)) return null;
  const path = fm.joinPath(fm.cacheDirectory(), 'capp-v1-' + pose + '.png');
  try {
    if (fm.fileExists(path)) return fm.readImage(path);
    const req = request('/design/pet-states-v1/' + pose + '.png');
    const image = await req.loadImage();
    fm.writeImage(path, image);
    return image;
  } catch {return null;}
}
function text(parent, str, size, color, bold) {
  const t = parent.addText(str);
  t.font = bold ? Font.semiboldSystemFont(size) : Font.systemFont(size);
  t.textColor = new Color(color);
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.68;
  return t;
}
function card(row, role, person, image) {
  const box = row.addStack();
  box.layoutVertically();
  box.backgroundColor = new Color(role === 'cat' ? '#FBE6D4' : '#E1EFDC');
  box.cornerRadius = 17;
  box.setPadding(3, 5, 6, 5);
  box.addSpacer();
  const top = box.addStack();
  top.addSpacer();
  const [animal, action] = person.pose.split('-');
  if (image) {
    const avatar = top.addImage(image);
    avatar.imageSize = new Size(62, 62);
  } else {
    text(top, {cat:'🐱', samoyed:'🐶', tusong:'🐕', pig:'🐷'}[animal] || '🐾', 34, ink);
  }
  top.addSpacer();
  const name = box.addStack();
  name.addSpacer();text(name, person.name, 13, ink, true);name.addSpacer();
  box.addSpacer(2);
  const caption = box.addStack();
  caption.addSpacer();text(caption, labels[action] || '在小窝', 11, muted);caption.addSpacer();
  box.addSpacer();
}

let pair, offline = false;
try { pair = await load(); }
catch {
  offline = true;
  if (expired && fm.fileExists(snapshot)) fm.remove(snapshot);
  if (!expired && fm.fileExists(snapshot)) {
    try { pair = JSON.parse(fm.readString(snapshot)); } catch {}
  }
}
if (pair) {
  const roles = small ? [pair.me === 'cat' ? 'dog' : 'cat'] : ['cat','dog'];
  const images = await Promise.all(roles.map(role => portrait(pair[role].pose)));
  const header = w.addStack();
  header.centerAlignContent();
  text(header, offline ? '上次同步' : small ? '♥ 此刻' : '♥ 我们此刻', 12, muted, true);
  header.addSpacer(4); header.addSpacer();
  const time = header.addDate(new Date(pair.synced));
  time.font = Font.systemFont(10);time.textColor = new Color(muted);time.applyRelativeStyle();
  w.addSpacer(6);
  const row = w.addStack();
  row.layoutHorizontally();
  card(row, roles[0], pair[roles[0]], images[0]);
  if (!small) {
    row.addSpacer(6);card(row, roles[1], pair[roles[1]], images[1]);
  }
} else {
  w.addSpacer();text(w, '♥ 我们的小窝', 15, ink, true);w.addSpacer(6);
  const hint = text(w, expired ? '请回小窝重新生成组件脚本' : '暂时连不上小窝，请检查 Tailscale 和 Mac', 12, muted);
  hint.lineLimit = 3;
  w.addSpacer();
}
// This is a request, not a timer. iOS chooses the actual refresh time.
w.refreshAfterDate = new Date(Date.now() + 15 * 60000);
Script.setWidget(w);
if (!config.runsInWidget) await w.presentMedium();
Script.complete();
