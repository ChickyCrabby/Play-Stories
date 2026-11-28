# Audio Recording Script — Play Stories

_Generated from the story JSON by `tools/export_audio_script.py` – do not edit by hand._

## Recording specification
- **Narrator:** warm, natural, youthful **female** voice. English: **British English (en-GB)**. Chinese: **standard Mandarin (Putonghua, zh-CN)**.
- **Pronunciation first:** never trade accuracy for a 'childlike' sound. A fluent speaker of each language must review every file before it is marked `approved`.
- **One file per sentence** (exact file names below). Character lines are read by the same narrator using the gentle character voice described.
- **Format:** MP3, mono, 44.1 kHz, 128 kbps; loudness ≈ −16 LUFS (narration), 0.25 s silence at start and end, no music, no reverb, no mouth clicks.
- **Pace:** unhurried, toddler-friendly (≈ 2.3 words/s English, ≈ 3.5 characters/s Mandarin). Mandarin tones fully pronounced; 一 and 不 tone sandhi as spoken naturally.
- After recording: put files in place → `python3 tools/build_audio_manifest.py` → open `tools/cue-timer.html` to mark the cue words (animation timing) → save the updated story JSON.

## The Three Little Pigs · 三只小猪

### Voices
| Speaker | Direction |
|---|---|
| Narrator · 旁白 | Warm, gentle, youthful female storyteller. Clear and unhurried. |
| Pig in the yellow hat · 戴黄帽子的小猪 | Cheerful and bouncy, a little higher than the narrator. (EN: en-GB-LibbyNeural, raised pitch; ZH: zh-CN-XiaoxiaoNeural, raised pitch) |
| Pig in the green hat · 戴绿帽子的小猪 | Playful and giggly, light and quick. (EN: en-GB-LibbyNeural, raised pitch; ZH: zh-CN-XiaoxiaoNeural, raised pitch) |
| Pig in the blue cap · 戴蓝帽子的小猪 | Calm, kind and proud; steady, slightly lower than the other pigs. (EN: en-GB-LibbyNeural, raised pitch; ZH: zh-CN-XiaoxiaoNeural, raised pitch) |
| All three pigs · 三只小猪 | Happy chorus (three takes layered, or one bright voice). (EN: en-GB-LibbyNeural, raised pitch; ZH: zh-CN-XiaoxiaoNeural, raised pitch) |
| Wolf · 狼 | Soft, silly male storyteller voice (EN: en-GB-RyanNeural, ZH: zh-CN-YunxiNeural), a little slower; never scary or growly. |

### Title and ending
| File (en / zh) | English | 中文 | Status en / zh |
|---|---|---|---|
| `three-little-pigs/title.mp3` | The Three Little Pigs | 三只小猪 (sān zhī xiǎo zhū) | 🟡 draft / 🟡 draft |
| `three-little-pigs/the-end.mp3` | The end! | 故事讲完啦！ | 🟡 draft / 🟡 draft |

### Page 1
| File | Speaker | English | 中文 | Cue words (mark these) | Status en / zh |
|---|---|---|---|---|---|
| `page-01-s1.mp3` | Narrator | Once upon a time, there were three little pigs. | 从前，有三只小猪。 | three / 三 | 🟡 draft / 🟡 draft |
| `page-01-s2.mp3` | Narrator | One had a yellow hat, one had a green hat, and one had a blue cap. | 一只戴着黄帽子，一只戴着绿帽子，还有一只戴着蓝帽子。 | blue / 蓝; green / 绿; yellow / 黄 | 🟡 draft / 🟡 draft |
| `page-01-s3.mp3` | All three pigs | “Let's build our own houses!” | “我们来盖自己的房子吧！” | — | 🟡 draft / 🟡 draft |

### Page 2
| File | Speaker | English | 中文 | Cue words (mark these) | Status en / zh |
|---|---|---|---|---|---|
| `page-02-s1.mp3` | Narrator | The pig in the yellow hat built a house of straw. | 戴黄帽子的小猪，用稻草盖了一座房子。 | built / 盖; straw / 稻草 | 🟡 draft / 🟡 draft |
| `page-02-s2.mp3` | Narrator | Swish, swish! It was done in no time. | 沙沙，沙沙！一下子就盖好了。 | Swish / 沙沙 | 🟡 draft / 🟡 draft |
| `page-02-s3.mp3` | Pig in the yellow hat | “My straw house is ready!” | “我的草房子盖好啦！” | — | 🟡 draft / 🟡 draft |

### Page 3
| File | Speaker | English | 中文 | Cue words (mark these) | Status en / zh |
|---|---|---|---|---|---|
| `page-03-s1.mp3` | Narrator | The pig in the green hat built a house of sticks. | 戴绿帽子的小猪，用木棍盖了一座房子。 | built / 盖; sticks / 木棍 | 🟡 draft / 🟡 draft |
| `page-03-s2.mp3` | Narrator | Tap, tap, tap! Up went the sticks, one by one. | 嗒、嗒、嗒！木棍一根一根地立起来了。 | Tap / 嗒 | 🟡 draft / 🟡 draft |
| `page-03-s3.mp3` | Pig in the green hat | “My stick house is ready!” | “我的木房子盖好啦！” | — | 🟡 draft / 🟡 draft |

### Page 4
| File | Speaker | English | 中文 | Cue words (mark these) | Status en / zh |
|---|---|---|---|---|---|
| `page-04-s1.mp3` | Narrator | The pig in the blue cap built a house of bricks. | 戴蓝帽子的小猪，用砖块盖了一座房子。 | bricks / 砖块; built / 盖 | 🟡 draft / 🟡 draft |
| `page-04-s2.mp3` | Narrator | Brick by brick, slowly and carefully. | 一块又一块，慢慢地、仔细地盖。 | Brick by brick / 一块又一块 | 🟡 draft / 🟡 draft |
| `page-04-s3.mp3` | Pig in the blue cap | “My brick house is nice and strong!” | “我的砖房子又漂亮又结实！” | strong / 结实 | 🟡 draft / 🟡 draft |

### Page 5
| File | Speaker | English | 中文 | Cue words (mark these) | Status en / zh |
|---|---|---|---|---|---|
| `page-05-s1.mp3` | Narrator | One day, a wolf came along. | 有一天，一只狼走了过来。 | wolf / 狼 | 🟡 draft / 🟡 draft |
| `page-05-s2.mp3` | Wolf | “Little pigs, little pigs, let me come in!” | “小猪，小猪，让我进来吧！” | — | 🟡 draft / 🟡 draft |
| `page-05-s3.mp3` | All three pigs | “No, no, no!” | “不行，不行，不行！” | — | 🟡 draft / 🟡 draft |

### Page 6
| File | Speaker | English | 中文 | Cue words (mark these) | Status en / zh |
|---|---|---|---|---|---|
| `page-06-s1.mp3` | Wolf | “Then I'll huff and I'll puff!” | “那我就呼呼地吹！” | puff / 吹 | 🟡 draft / 🟡 draft |
| `page-06-s2.mp3` | Narrator | The wolf blew and blew, but the brick house did not move. | 狼吹呀吹，可是砖房子一动也不动。 | blew / 吹; did not move / 一动也不动 | 🟡 draft / 🟡 draft |

### Page 7
| File | Speaker | English | 中文 | Cue words (mark these) | Status en / zh |
|---|---|---|---|---|---|
| `page-07-s1.mp3` | Narrator | The three little pigs were safe inside the brick house. | 三只小猪在砖房子里，很安全。 | brick house / 砖房子; safe / 安全 | 🟡 draft / 🟡 draft |
| `page-07-s2.mp3` | All three pigs | “Hooray! We are safe!” | “太好了！我们很安全！” | — | 🟡 draft / 🟡 draft |
| `page-07-s3.mp3` | Narrator | The wolf was all out of puff. | 狼吹得一点力气也没有了。 | puff / 力气 | 🟡 draft / 🟡 draft |

### Page 8
| File | Speaker | English | 中文 | Cue words (mark these) | Status en / zh |
|---|---|---|---|---|---|
| `page-08-s1.mp3` | Wolf | “I'm sorry, little pigs. Goodbye!” | “小猪们，对不起，再见啦！” | Goodbye / 再见 | 🟡 draft / 🟡 draft |
| `page-08-s2.mp3` | Narrator | The three little pigs waved goodbye. | 三只小猪挥挥手说再见。 | waved / 挥挥手 | 🟡 draft / 🟡 draft |
| `page-08-s3.mp3` | Narrator | And they lived happily together in their strong brick house. | 从此，他们在结实的砖房子里，开开心心地生活在一起。 | happily / 开开心心 | 🟡 draft / 🟡 draft |

### Vocabulary words (`assets/audio/{en|zh}/vocab/`)
| File | English | 中文 | Pinyin |
|---|---|---|---|
| `pig.mp3` | pig | 小猪 | xiǎo zhū |
| `three.mp3` | three | 三 | sān |
| `straw.mp3` | straw | 稻草 | dàocǎo |
| `house.mp3` | house | 房子 | fángzi |
| `sticks.mp3` | sticks | 木棍 | mùgùn |
| `bricks.mp3` | bricks | 砖块 | zhuānkuài |
| `wolf.mp3` | wolf | 狼 | láng |
| `blow.mp3` | blow | 吹 | chuī |
| `wind.mp3` | wind | 风 | fēng |
| `brick-house.mp3` | brick house | 砖房子 | zhuān fángzi |
| `safe.mp3` | safe | 安全 | ānquán |
| `wave.mp3` | wave | 挥手 | huīshǒu |
| `rainbow.mp3` | rainbow | 彩虹 | cǎihóng |
| `happy.mp3` | happy | 开心 | kāixīn |
| `flower.mp3` | flower | 花 | huā |
| `sun.mp3` | sun | 太阳 | tàiyáng |
| `butterfly.mp3` | butterfly | 蝴蝶 | húdié |
| `cloud.mp3` | cloud | 云 | yún |
| `tree.mp3` | tree | 树 | shù |
| `straw-house.mp3` | straw house | 草房子 | cǎo fángzi |
| `stick-house.mp3` | stick house | 木房子 | mù fángzi |

### Read & Play prompts (`assets/audio/{en|zh}/three-little-pigs/`)
| File | English | 中文 |
|---|---|---|
| `activity-01-prompt.mp3` | How many little pigs? Let's count! | 有几只小猪？我们来数一数！ |
| `activity-01-praise.mp3` | Yes! Three little pigs! | 对啦！三只小猪！ |
| `activity-01-hint.mp3` | Let's count together: one, two, three! | 我们一起数：一、二、三！ |
| `activity-02-prompt.mp3` | Can you find the straw? Tap it! | 稻草在哪里？点一点！ |
| `activity-02-praise.mp3` | You found the straw! | 你找到稻草啦！ |
| `activity-02-hint.mp3` | The straw is yellow, next to the house. | 稻草是黄色的，在房子旁边。 |
| `activity-03-prompt.mp3` | Can you find the sticks? Tap them! | 木棍在哪里？点一点！ |
| `activity-03-praise.mp3` | You found the sticks! | 你找到木棍啦！ |
| `activity-03-hint.mp3` | The sticks are brown, on the grass. | 木棍是棕色的，在草地上。 |
| `activity-04-prompt.mp3` | Tap the bricks to help build the house! | 点一点砖块，帮小猪盖房子！ |
| `activity-04-praise.mp3` | You built a strong brick house! | 你盖了一座结实的砖房子！ |
| `activity-04-hint.mp3` | Tap the pile of bricks. | 点一点那堆砖块。 |
| `activity-05-prompt.mp3` | Where is the wolf? Tap the wolf! | 狼在哪里？点一点狼！ |
| `activity-05-praise.mp3` | There he is! Hello, wolf! | 找到啦！狼，你好！ |
| `activity-05-hint.mp3` | The wolf is grey, with a purple scarf. | 狼是灰色的，戴着紫色的围巾。 |
| `activity-06-prompt.mp3` | Tap the wolf to help him puff! | 点一点狼，帮他呼呼地吹！ |
| `activity-06-praise.mp3` | Huff and puff! The brick house is still standing! | 呼呼！砖房子还是好好的！ |
| `activity-06-hint.mp3` | Tap the wolf. | 点一点狼。 |
| `activity-07-prompt.mp3` | Which house kept the pigs safe? | 哪座房子保护了小猪？ |
| `activity-07-praise.mp3` | Yes! The strong brick house! | 对啦！是结实的砖房子！ |
| `activity-07-hint.mp3` | It is made of bricks. | 它是用砖块盖的。 |
| `activity-08-prompt.mp3` | Tap each little pig to wave goodbye! | 点一点每只小猪，挥手说再见！ |
| `activity-08-praise.mp3` | Goodbye, little pigs! See you next time! | 小猪们，再见！下次见！ |
| `activity-08-hint.mp3` | Tap a little pig. | 点一点小猪。 |

### Learning games prompts (`assets/audio/{en|zh}/three-little-pigs/`)
| File | English | 中文 |
|---|---|---|
| `learn-q1.mp3` | Listen and tap: wolf! | 听一听，点一点：狼！ |
| `learn-q2.mp3` | How many little pigs can you see? | 你看到几只小猪？ |
| `learn-q3.mp3` | Can you find the bricks? | 你能找到砖块吗？ |
| `learn-q4.mp3` | Which pig has a blue cap? | 哪只小猪戴着蓝帽子？ |
| `learn-q5.mp3` | Which house did the pig in the yellow hat build? | 戴黄帽子的小猪盖了哪座房子？ |
| `learn-q6.mp3` | Which house was the strongest? | 哪座房子最结实？ |
| `learn-q7.mp3` | Who huffed and puffed? | 是谁呼呼地吹？ |

## Shared encouragement (`assets/audio/{en|zh}/feedback/`)
Always warm and encouraging – never disappointed.

| File | English | 中文 |
|---|---|---|
| `praise-1.mp3` | Well done! | 真棒！ |
| `praise-2.mp3` | Yes, that's right! | 答对啦！ |
| `praise-3.mp3` | Great job! | 你真厉害！ |
| `try-again.mp3` | Let's try again! | 我们再试一次吧！ |
| `try-again-2.mp3` | Almost! Have another look. | 差一点点！再看一看。 |
| `lets-play.mp3` | Let's play! | 我们来玩吧！ |
| `all-done.mp3` | You did it! All done! | 你做到了！全部完成啦！ |
| `turn-page.mp3` | Let's turn the page! | 我们翻到下一页吧！ |
