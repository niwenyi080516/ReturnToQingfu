// Original fictional campus dialogue. Only the greeting remembers this session.
export type WangTopic = 'wang' | 'last' | 'wait' | 'topics' | 'shade' | 'rain' | 'run' | 'promise' | 'pair'
type Choice = { label: string; to: WangTopic }
const reply = (label: string, to: WangTopic): Choice => ({label, to})
const menu = reply('聊点别的。', 'topics')
const home = reply('回到开场。', 'wang')

export function wangDialogue(topic: WangTopic, returning: boolean, together: boolean) {
  const lines: Record<WangTopic, string> = {
    wang: returning ? '回来了？刚才聊到哪儿了？对了，倪文一那句「再投最后一个」。'
      : '嗨，我是王志楠。倪文一跟你说过「再投最后一个」吗？上回他说完，我就去操场跑了一圈。你猜怎么着？',
    last: '我跑回来，球正好滚到我脚边。他就喊了一声「传一下」……结果我俩打到路灯都亮了。',
    wait: '其实我也没想走。以前放学总在这块石头旁边等人，谁先到，谁就替大伙儿看着书包。',
    topics: '想去哪儿？现在不用赶上课铃，可以挑条平时没走过的路。',
    shade: '往黄砖路那边走吧。太阳一斜，树影会从路中间慢慢爬上花池。以前走得太急，都没注意它什么时候变过。',
    rain: '下雨我就绕南区连廊。有一回雨大到看不清对面，几个本来赶着回家的人，索性在檐下聊到雨停。',
    run: '跑道外圈好跑一点。我以前常跟自己说，到了下一个弯就停。真到了，又觉得再跑半圈也行。',
    promise: '下次回来不用约时间。谁先到，就在校训石旁等一会儿。要是没等到，给对方留一张今天的校园。',
    pair: '倪文一，看镜头！',
  }
  const choices: Record<WangTopic, Choice[]> = {
    wang: [reply('他还在投？', 'last'), menu],
    last: [reply('你不是要回去吗？', 'wait'), menu],
    wait: [menu, home],
    topics: [
      reply('去黄砖路看看树影。', 'shade'), reply('下雨时你会去哪儿？', 'rain'),
      reply('操场上有什么故事？', 'run'), reply('下次回来还在这儿见？', 'promise'), home,
    ],
    shade: [reply('要是下雨呢？', 'rain'), menu],
    rain: [reply('下次回来还在这儿见？', 'promise'), menu],
    run: [reply('那最后一球呢？', 'last'), menu],
    promise: [reply('再走一回黄砖路吧。', 'shade'), menu],
    pair: [],
  }
  const options = choices[topic].slice()
  if (together && topic !== 'pair') options.push(reply('给你俩拍张合影吧。', 'pair'))
  return { line: lines[topic], options }
}
