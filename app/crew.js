// 함께 쓰는 선생님. 새 선생님이 신청하면 관리하는 선생님이 허용한다.
// 목록은 관리하는 선생님만 본다. 자료와 필기는 관리하는 선생님도 볼 수 없다(보안 규칙).
export function crew(store, me) {
  const ask = 'asks/' + me.uid, list = o => Object.entries(o || {}).map(([uid, v]) => ({ uid, name: v.name || '이름 없음', mail: v.mail || '', t: v.t || 0, head: !!v.head })).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  return {
    ask: () => store.set(ask, { name: (me.name || me.mail).slice(0, 60), mail: me.mail, t: store.now() }), asked: () => store.get(ask), back: () => store.set(ask, null),
    wait: cb => store.onValue('teachers/' + me.uid, v => { if (v != null) cb(); }, () => {}),
    async look() { const [a, t] = await Promise.all([store.get('asks'), store.get('teachers')]); return { asks: list(a), all: list(t).filter(x => x.uid !== me.uid) }; },
    admit: a => store.update('/', { ['teachers/' + a.uid]: { name: a.name, mail: a.mail, t: store.now() }, ['asks/' + a.uid]: null }),
    refuse: uid => store.set('asks/' + uid, null), drop: uid => store.set('teachers/' + uid, null)
  };
}
