(() => {
  const peers = window.gardenPeers = {
    list: [], connected: false, invite: "", onChime: null,
    update() {}, wave() {}, chime() {}
  };
  const url = new URL(location.href);
  const room = url.searchParams.get("garden");
  if (!/^https?:$/.test(url.protocol) || !/^[\w-]{24}$/.test(room)) return;

  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const client = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
  const headers = { "Content-Type": "application/json", "X-Garden-Room": room };
  const targets = new Map();
  const pending = [];
  let frame = performance.now(), nextPoll = 0, waveEnd = 0, busy = false;
  let cursor = -1, sequence = 0;

  peers.wave = () => { waveEnd = performance.now() + 2500; };
  peers.chime = index => {
    if (peers.connected && Number.isInteger(index) && index >= 0 && index < 6 && pending.length < 12) {
      pending.push([++sequence, index]);
    }
  };

  async function exchange({ x, z, yaw, sitting }, now) {
    busy = true;
    nextPoll = now + 125;
    const count = pending.length;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    let notes;
    try {
      const response = await fetch("/visitors", {
        method: "POST", headers, signal: controller.signal, redirect: "error",
        body: JSON.stringify({
          client, x, z, yaw, sitting: !!sitting, cursor, notes: pending,
          wave: Math.max(0, (waveEnd - now) / 1000)
        })
      });
      if (!response.ok) throw new Error();
      const state = await response.json();
      peers.full = !!state.full;
      if (peers.full) {
        peers.connected = false;
        peers.list = [];
        nextPoll = performance.now() + 2200;
        return;
      }
      if (!Array.isArray(state.visitors)) throw new Error();
      const previous = new Map(peers.list.map(p => [p.id, p]));
      targets.clear();
      peers.list = state.visitors.map(target => {
        targets.set(target.id, target);
        const visitor = previous.get(target.id) || { ...target };
        visitor.wave = target.wave;
        visitor.sitting = target.sitting;
        return visitor;
      });
      peers.invite = ["localhost", "127.0.0.1"].includes(url.hostname) ? state.invite : url.href;
      peers.connected = true;
      cursor = state.cursor;
      pending.splice(0, count);
      notes = state.notes;
    } catch {
      peers.connected = false;
      peers.invite = "";
      peers.list = [];
      pending.length = 0;
      cursor = -1;
      nextPoll = performance.now() + 2000;
    } finally {
      clearTimeout(timeout);
      busy = false;
    }
    if (notes && peers.onChime) notes.forEach(index => peers.onChime(index));
  }

  peers.update = pose => {
    const now = performance.now();
    const dt = (now - frame) / 1000;
    frame = now;
    const blend = 1 - Math.exp(-12 * dt);
    for (const visitor of peers.list) {
      const target = targets.get(visitor.id);
      visitor.x += (target.x - visitor.x) * blend;
      visitor.z += (target.z - visitor.z) * blend;
      const rotation = target.yaw - visitor.yaw;
      visitor.yaw += Math.atan2(Math.sin(rotation), Math.cos(rotation)) * blend;
      visitor.wave = Math.max(0, visitor.wave - dt);
    }
    if (!busy && now >= nextPoll) exchange(pose, now);
  };

  addEventListener("pagehide", () => {
    if (!peers.connected) return;
    fetch("/visitors", {
      method: "POST", headers, keepalive: true, redirect: "error",
      body: JSON.stringify({ client, leave: true })
    }).catch(() => {});
  });
})();
