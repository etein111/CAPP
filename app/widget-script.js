// 我们的小窝 · Scriptable。首次请在 App 内点 ▶，以后由 iOS 调度。
// 安装票据只可兑换一次。长期只读凭据存入 iPhone 钥匙串。
const home = '__CAPP_ORIGIN__';
const ticket = '__CAPP_TICKET__';
const identity = 'capp.widget.' + ticket.slice(0, 16);
const fm = FileManager.local();
const snapshot = fm.joinPath(fm.libraryDirectory(), identity + '.json');
const labels = {idle:'空闲中', work:'正在工作', game:'正在玩游戏', calligraphy:'正在写字', school:'上学路上',
  sleep:'睡得正香', eat:'正在吃饭', bath:'正在洗澡', toilet:'在上厕所', cook:'正在做饭',
  outing:'和朋友出去玩', hotpot:'正在吃火锅', lesson:'正在上课',
  chores:'正在做家务', miss:'好想你呀', shopping:'正在购物', drowsy:'有点犯困', subway:'正在挤地铁', cold:'冷得发抖', workout:'正在撸铁'};
const small = config.widgetFamily === 'small';
const w = new ListWidget();
w.setPadding(7, 10, 7, 10);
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
  const req = request(pair ? '/api/widget/pair' : '/api/widget?portraits=1&duration=1&t=' + Date.now());
  req.method = pair ? 'POST' : 'GET';
  req.headers = {'Cache-Control':'no-cache',Authorization:(pair ? 'WidgetPair ' : 'Widget ') + token};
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
  if (!['cat','dog'].includes(pair.me) || !pair.cat?.pose || !pair.dog?.pose) throw Error('状态不完整');
  pair.synced = Date.now();
  try { fm.writeString(snapshot, JSON.stringify(pair)); } catch {}
  return pair;
}
function portrait(person) {
  try { return person.png ? Image.fromData(Data.fromBase64String(person.png)) : null; }
  catch { return null; }
}
function text(parent, str, size, color, bold) {
  const t = parent.addText(str);
  t.font = bold ? Font.semiboldSystemFont(size) : Font.systemFont(size);
  t.textColor = new Color(color);
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.68;
  return t;
}
function duration(box, since) {
  if (!Number.isFinite(since) || since <= 0) return;
  const line = box.addStack();
  line.centerAlignContent();
  line.addSpacer();
  if (offline) {
    // Freeze the duration at the last confirmed snapshot.
    const minutes = Math.max(0, Math.floor((pair.synced - since) / 60000));
    text(line, minutes ? `当时已持续 ${minutes} 分钟` : '当时不足 1 分钟', 10, muted);
  } else {
    text(line, '已持续', 10, muted);
    line.addSpacer(3);
    const timer = line.addDate(new Date(Math.min(since, Date.now())));
    timer.font = Font.semiboldSystemFont(11);
    timer.textColor = new Color(ink);
    timer.applyTimerStyle();
  }
  line.addSpacer();
}
function card(row, role, person, image) {
  const box = row.addStack();
  box.layoutVertically();
  box.backgroundColor = new Color(role === 'cat' ? '#FBE6D4' : '#E1EFDC');
  box.cornerRadius = 17;
  box.setPadding(2, 4, 4, 4);
  box.addSpacer();
  const top = box.addStack();
  top.addSpacer();
  const [animal, action] = person.pose.split('-');
  if (image) {
    const avatar = top.addImage(image);
    avatar.imageSize = new Size(52, 52);
  } else {
    text(top, {cat:'🐱', samoyed:'🐶', tusong:'🐕', pig:'🐷'}[animal] || '🐾', 34, ink);
  }
  top.addSpacer();
  const name = box.addStack();
  name.addSpacer();text(name, person.name, 13, ink, true);name.addSpacer();
  box.addSpacer(2);
  const caption = box.addStack();
  caption.addSpacer();text(caption, labels[action] || '在小窝', 11, muted);caption.addSpacer();
  box.addSpacer(2);
  duration(box, person.since);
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
  const images = roles.map(role => portrait(pair[role]));
  const header = w.addStack();
  header.centerAlignContent();
  text(header, offline ? '离线 · 上次状态' : small ? '♥ 此刻' : '♥ 我们此刻', 12, muted, true);
  w.addSpacer(4);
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
w.refreshAfterDate = new Date(Date.now() + 2 * 60000);
Script.setWidget(w);
if (!config.runsInWidget) await w.presentMedium();
Script.complete();
