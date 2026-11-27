/**
 * locales.js — bilingual strings. The default language is controlled by
 * DEFAULT_LANG below (game UI has NO language switcher by design).
 */
export const DEFAULT_LANG = 'en';

export const LOCALES = {
  en: {
    game_title: 'Fruit Slasher',
    site_url: 'pipygames.com',

    // boot splash
    loading: 'Loading',
    health_notice: 'Resist bad games, refuse pirated games. Mind safety, stay healthy. Moderate play, avoid addiction. Reasonable time, enjoy a healthy life.',

    // menu
    play: 'PLAY',
    how_to_play: 'HOW TO PLAY',
    more_games: 'MORE GAMES',
    menu_music: 'Music',
    menu_sound: 'Sound',
    menu_fullscreen: 'Fullscreen',
    tap_to_start: 'Tap anywhere to start!',

    // tutorial
    tut_skip: 'SKIP',
    tut_step: 'Step {n} / {total}',
    tut1_title: 'Slice the fruits!',
    tut1_body: 'Drag across a fruit to slash it. Swipe fast, chain big combos!',
    tut1_goal: 'Slice the fruit to continue',
    tut2_title: 'Beware of bombs!',
    tut2_body: 'Never touch the bombs — one slash and the round is over!',
    tut2_goal: 'Slice the fruit, avoid the bomb',
    tut3_title: 'Don\'t drop fruits!',
    tut3_body: 'Every fruit you slice adds +1 second. A dropped fruit costs a heart. You have 3 hearts!',
    tut3_goal: 'Slice {n} more fruits',
    tut_done: 'Great job! Let\'s go!',

    // HUD
    hud_score_label: 'SLICED',
    hud_time_label: 'TIME',
    hud_best: 'BEST {n}',

    // pause
    paused: 'PAUSED',
    resume: 'RESUME',
    restart: 'RESTART',
    main_menu: 'MENU',
    watch_tutorial: 'REPLAY TUTORIAL',

    // game over
    time_over: 'TIME OVER!',
    game_over: 'GAME OVER!',
    results: 'GAME RESULTS',
    score: 'SCORE',
    best_score: 'BEST',
    new_record: 'NEW RECORD!',
    bombed: 'You slashed a bomb!',
    dropped: 'Too many fruits dropped!',

    // share
    share: 'SHARE',
    share_title: 'Share your score',
    share_nickname: 'Your nickname (optional)',
    share_nickname_ph: 'e.g. FruitNinja42',
    share_copy_link: 'Copy link',
    share_link_copied: 'Link copied!',
    share_card_hint: 'Card saved! Open {platform}, publish it and paste the link.',
    share_text: 'I scored {score} points in Fruit Slasher — can you beat me?',
    share_invite: 'invites you to play Fruit Slasher on pipygames.com!',
    share_close: 'CLOSE',

    // misc
    continue_tap: 'Tap to continue',
    wave_name: 'Wave {n} — {name}',
  },

  zh: {
    game_title: '水果飞刀',
    site_url: 'pipygames.com',

    loading: '加载中',
    health_notice: '抵制不良游戏，拒绝盗版游戏。注意自我保护，谨防受骗上当。适度游戏益脑，沉迷游戏伤身。合理安排时间，享受健康生活。',

    play: '开始游戏',
    how_to_play: '玩法教学',
    more_games: '更多游戏',
    menu_music: '音乐',
    menu_sound: '音效',
    menu_fullscreen: '全屏',
    tap_to_start: '点击任意处开始！',

    tut_skip: '跳过',
    tut_step: '第 {n} / {total} 步',
    tut1_title: '切开水果！',
    tut1_body: '用手指或鼠标划过水果即可切开。划得越快，连击越高！',
    tut1_goal: '切开水果继续',
    tut2_title: '小心炸弹！',
    tut2_body: '千万不要碰到炸弹——切到一颗本局立即结束！',
    tut2_goal: '切开水果，避开炸弹',
    tut3_title: '别让水果掉落！',
    tut3_body: '每切一个水果加 1 秒。水果掉落会扣一颗心，你只有 3 颗心！',
    tut3_goal: '再切开 {n} 个水果',
    tut_done: '太棒了！开始吧！',

    hud_score_label: '已切',
    hud_time_label: '时间',
    hud_best: '最高 {n}',

    paused: '已暂停',
    resume: '继续游戏',
    restart: '重新开始',
    main_menu: '主菜单',
    watch_tutorial: '重看教学',

    time_over: '时间到！',
    game_over: '游戏结束！',
    results: '本局成绩',
    score: '得分',
    best_score: '最高分',
    new_record: '新纪录！',
    bombed: '你切到了炸弹！',
    dropped: '掉落的水果太多了！',

    share: '分享',
    share_title: '分享你的成绩',
    share_nickname: '你的昵称（可选）',
    share_nickname_ph: '例如：水果达人',
    share_copy_link: '复制链接',
    share_link_copied: '链接已复制！',
    share_card_hint: '卡片已保存！打开 {platform} 发布并粘贴链接。',
    share_text: '我在《水果飞刀》中砍出了 {score} 分，你能超过我吗？',
    share_invite: '邀请你来 pipygames.com 玩《水果飞刀》！',
    share_close: '关闭',

    continue_tap: '点击继续',
    wave_name: '第 {n} 波 —— {name}',
  },
};

export function getLocale() {
  return DEFAULT_LANG;
}
