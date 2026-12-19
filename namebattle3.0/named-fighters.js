// イベント用の固有ネーム設定。UTF-8 で保存し、ページを再読み込みしてください。
// 名前の前後の空白・全角英数は同一扱い。書かない項目は通常の名前生成に任せます。
//
// 指定できる項目（すべて任意）:
//   job          : 職業ID（例: "raijin", "samurai"）
//   weapon       : 武器ID（例: "kaiser_kn", "daisho"）
//   rare         : true にすると確定レア扱い（✦演出＋能力1.16倍）
//   qualityBoost : レア時の能力倍率を上書き（例: 1.15 / 1.16。省略時は 1.16）
//   title        : 固有の称号（例: "金の王冠、給食帽の下"）
//   hairMain     : 固有の髪色（例: "#ffd43b"）
//   hairShade    : 固有の髪の影色（例: "#b58900"）
//   stats        : 能力値の直接指定（maxHp は 1～9999、atk/def/spd/luck は 1～999、作戦加算前）
//
// 職業・武器のIDと共鳴の組み合わせは guide.html（「技の図鑑」末尾の設定表）を参照。
// 例:
//   "校長先生": { job:"samurai", weapon:"daisho", rare:true, title:"朝礼の剣豪", stats:{ maxHp:888, atk:120 } },
//   "給食当番": { stats:{ luck:150 } },
globalThis.BON_NAMED_FIGHTERS = {
  // 名前限定職。左側をイベントで使う名前に変えてください。
  "雷神": { job: "raijin" },
  "悪魔": { job: "devil" },
  "殺人鬼": { job: "killer" },
  "学者": { job: "scholar" },

  // 固有キャラ設定（レア補正・称号・髪色などもここで一元管理）
  "おくたにゆうすけ": {
    job: "raijin",
    weapon: "kaiser_kn",
    rare: true,
    qualityBoost: 1.20,
    title: "金の王冠、給食帽の下",
    hairMain: "#ffd43b",
    hairShade: "#b58900"
  },
  "おくたにひなこ": {
    job: "whitemage_angel",
    weapon: "trumpet",
    rare: true,
    qualityBoost: 1.14,
    title: "星空に響く天使のラッパ",
    hairMain: "#ff85c0",
    hairShade: "#c44586"
  },
  "なかあきとおる": { job: "killer", weapon: "orichalcum" },
  "こうださき": { job: "tamer", weapon: "grimoire" },
  "なかむらさつき": { job: "vampire", weapon: "rapier" },
  "たかぎなおと": { job: "duelist", weapon: "deck",rare: true },
  "すずきしゅういちろう": { job: "tamer", weapon: "flute" },
  "すずきかよ": { job: "fairy", weapon: "apollo_harp",rare: true },
  "たかぎえな": { job: "necromancer", weapon: "ossuary" },
  "いさむりょうたろう": { job: "mimicry", weapon: "orichalcum" },
  "いさむゆな": { job: "puppet", weapon: "thread",rare: true },
  "さんさんライオン": {
    job: "berserker_lion",
    weapon: "kaiser_kn",
    rare: true,
    qualityBoost: 1.15,
    title: "百獣の王、校庭に降臨"
  },
  "サニーさん": {
    job: "summoner_sun",
    weapon: "sage_staff",
    rare: true,
    qualityBoost: 1.15,
    title: "遠足の日の太陽神"
  }
};
