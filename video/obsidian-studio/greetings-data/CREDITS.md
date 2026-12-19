# Stroke data for the vertical greetings

The two vertical greetings in Ink/Greetings.inkml use open stroke-order data. The other eight greetings come from the InkCommons Cursive writing systems engine. strokes.json holds only the characters used. Their licences differ from the MIT licence of this repository and apply to strokes.json and to the traces derived from it. These are traces 84 to 120 of Ink/Greetings.inkml, the trace groups `greeting-9` and `greeting-10` in Greetings.annotated.inkml.

| Greeting | Source | Version | Licence | SHA-256 of the downloaded file |
| --- | --- | --- | --- | --- |
| 歡迎 (zh-Hant-TW) | [AnimCJK](https://github.com/parsimonhi/animCJK), graphicsZhHant.txt, medians | commit 5bcfadee2ecdea8f87bea22fef6985017b116191 | Arphic Public License, see ARPHICPL.TXT | `0ef2ff93d3b9724b6bb12d2d8c805bf075e911bd0c11e69b774339808e02c7c8` |
| ようこそ (ja-Hira) | [KanjiVG](https://kanjivg.tagaini.net), kanjivg-20260714-main.zip, stroke paths | release r20260714 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), Copyright (C) 2009/2010/2011 Ulrich Apel | `b5df6cd2bc249dd49b8041eb99e38ba9f8dc6b9ea57962a80084b4a315d1a7fc` |

AnimCJK is derived from the Arphic PL KaitiM fonts and from Make Me a Hanzi. Both sources allow commercial use. Changes here: the characters are selected, the median polylines are smoothed and resampled, and timing and pressure are synthesised. The cells are scaled into one upright column. Their shapes are not edited.

## Order checks

- 歡 has 22 strokes. The four-stroke grass radical comes first, then the two mouths and 隹, with 欠 last. 迎 has 8 strokes, with 卬 first and the four-stroke walk radical last. Both match the Taiwan Ministry of Education stroke-order site (stroke-order.learningweb.moe.edu.tw, consulted only, licensed CC BY-NC-ND 3.0 TW).
- よ, う and こ have 2 strokes. そ is written in 1 stroke, as taught in schools today. A two-stroke handwritten form also exists. See the Wikipedia articles for each kana. The one for そ cites Oshiki (2003).
