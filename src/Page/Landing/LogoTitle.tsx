import { useEffect, useRef } from 'react';

const GOLD_D = 'M11.3 96.3L12 96.3L13.3 97.4L14.2 97.5L16 97.2L17.7 96.4L18.1 97.1L17.7 98.7L18 100.1L18.4 101.1L20 102.6L19.7 103.2L17.6 103.4L16.3 104L14.1 106.8L13.5 106.4L11.8 103.6L8.6 102.8L11.2 99.5ZM275.1 111.1L275.9 111.1L278.6 114.4L275.5 117.4L272.5 114.4ZM317.1 145.4L317.6 145.2L320.1 148.3L321.7 150.1L317.2 154.8L316.1 153.4L313 150.2L315.4 147.4ZM305.4 171.7L306.3 171.5L308.3 173.1L308.6 174L306.3 176.7L305.1 176.3L303.5 174Z';
const STARS_INK_D = 'M10.8 94.2L10.2 94.5L9.9 95.5L10.4 99.2L7.1 102L6.9 103L7.8 103.8L11.4 104.2L13 108.2L13.5 108.7L14.2 108.9L14.9 108.2L16.2 105.2L17.2 104.2L21.2 103.9L21.7 103.5L21.8 103L19 100L19.4 95.8L19.1 95L17.8 94.9L14.8 96.5L11.5 94.3ZM11.9 97L12.5 97L13.8 98.2L14.5 98.4L15.8 98.1L17.2 97.2L17.5 97.8L17 99.2L17.1 100.2L17.5 101L19.2 102.2L18.9 102.8L17 102.8L16 103.2L14.2 105.9L13.7 105.5L12.5 103L9.5 102.5L12.1 99.8ZM275.2 107L274.8 107.5L274.5 110L273.6 111.8L272.5 112.7L270.2 113.9L270 114.5L273.5 116.7L274.4 118.5L274.7 120.8L275.2 121.3L276.3 120.5L277.4 116.8L279 115.2L280.5 114.8L280.7 114.2L280.3 113.5L278.5 112.7L277.2 111.5L276.3 107.8L275.8 107ZM275.2 112L275.8 112L277.7 114.2L275.5 116.5L273.4 114.2ZM317 140L315.7 145L314.8 146.5L313 148.1L310.2 149.1L309.7 150L310 150.8L313.2 152.1L314.7 153.2L315.6 155L316.1 158.8L317.2 159.9L317.9 159.2L319.2 154.8L320.1 153.2L321.5 152.1L324.7 150.8L325 150L324.5 149.1L321.8 148.2L320 146.5L319.2 145L318.2 140.2L317.5 139.8ZM317.2 146.2L317.5 146.1L319.2 148.6L320.8 150L317.2 153.9L316.4 152.5L313.9 150L316 148ZM306 167.9L305.2 169L304.5 171.3L303.5 172.6L301.9 173.2L301.2 174.2L301.7 174.8L303.2 175.2L304.5 176.5L305.2 179.2L306 180L306.7 179.5L307.2 177L308.8 175.2L310.1 174.8L310.5 174.2L310.1 173.2L308.5 172.5L307.2 170.8L306.8 168.2ZM305.7 172.5L306.2 172.4L307.5 173.4L307.7 174L306.2 175.8L305.5 175.5L304.4 174Z';
const SOCKET_A_D = 'M186.1 22.2L188.2 22.1L190.5 23.2L191.9 24.2L193.8 26.8L194.7 29.8L194.8 33.8L194.5 37L193.6 40.1L189.5 40.5L185.3 40.6L181.2 40.9L180.5 40.6L180.1 40L179.2 37L178.9 33.8L179.1 31L180 27.5L182.2 24.2Z';

interface LetterStroke {
  id: string;
  d: string;
  sw: number;
  spineD: string;
  pts: [number, number][];
}

const LETTERS: LetterStroke[] = [
  { id: 'd', d: 'M66.2 6L58.8 7L54.2 8.2L48.2 10.9L47.6 12L48.2 13.3L49.6 14L48.9 15.2L48.4 18.5L49.2 19.5L50.7 20L49.8 21.5L50 22.8L51.5 23.9L54 23.9L55.2 23.4L55.8 24L57 39.5L57.7 43.2L58.9 55.8L59.7 59L59.9 61.8L59.5 62.6L57 63L55.5 64.2L55.1 67.2L55.9 68.5L57.3 69.2L56.2 71L57.1 73L57 75.2L58 76L62 76.8L65.5 76.8L73.5 75.8L81.2 73.7L86 71.8L90.2 69.8L95 66.5L99.5 62.5L102.9 58.5L104.8 55.2L106.8 50.8L108.5 42.5L108.5 37.8L106.8 28.5L104.8 24L102.7 20.5L100.8 18L96.8 14.2L91.8 10.7L87.8 8.8L81.8 6.9L75.2 6.1ZM71 21.2L78.5 22L84 24.2L86.8 26.2L89.5 28.9L91.6 32.2L92.6 35.8L92.7 42.5L91.6 46.5L89.5 49.9L86 53.5L81.6 56.5L75.8 58.9L75 58.2L72.9 41L72.1 36.8L71.6 30.2L70.5 22Z', sw: 36, spineD: 'M55 8L60 75L56 13L95 18L103 42L90 66L57 72', pts: [[55,8],[60,75],[56,13],[95,18],[103,42],[90,66],[57,72]] },
  { id: 'r1', d: 'M129.5 4L121.2 4.9L115.2 6.8L113.2 8.3L112.1 10L112.8 11.5L111.9 12.8L111.6 14L112.9 17L112.9 27.2L113.7 41.5L113.9 60.5L114.2 67L114.8 69.2L115.8 70.1L118.2 70.2L118.8 69.8L119.5 68.1L120.2 69.7L121.8 70.5L122.5 70.2L124 68.1L124.8 67.6L125.6 68.8L126.5 69.2L128.2 69L129 68.5L129.7 66L128.9 49.5L129.2 48.6L130.2 48.3L131.2 48.6L132.5 50.2L138.8 60.5L145.1 69.2L146.8 70.5L148 70.6L149.8 69.5L150 67.2L150.8 67.2L151.8 67.9L152.8 67.8L154.4 66.2L154.6 65.5L154.2 64.5L156.5 64.9L157.7 63.8L158 63L157.9 61.8L156.9 60L148.2 48.4L145.1 43.5L150.7 39.8L152.7 37.8L154.9 34.8L156.7 31L157.8 24.5L157.7 21.8L156.9 18L154.9 13.8L152.8 11L150.5 8.9L147.5 7L141.5 4.8L134.5 3.9ZM130.8 17L134.8 17.2L138.2 18.1L140.2 19.2L141.5 20.2L142.5 22.2L142.7 25.5L141.8 28.5L140.2 30.2L137.5 32.3L131.8 34.5L128.8 34.9L128.2 34.7L127.9 34L127.4 18.2L128.2 17.3Z', sw: 32, spineD: 'M120 6L121 70L120 10L151 16L150 34L125 42L154 67', pts: [[120,6],[121,70],[120,10],[151,16],[150,34],[125,42],[154,67]] },
  { id: 'a', d: 'M187.2 4.5L183.5 4.6L180.8 5.6L179.2 5.5L178.3 6L176 11.2L172 23.5L169.6 32.8L168.9 34.2L167.7 39L166.9 40.8L160.9 63.2L161 66L163 67.5L164.5 67L166.2 67.7L168.2 66.6L169 68L171.2 68.9L172.5 68.9L174.5 68.3L175.8 66.4L176.2 63.8L177.7 59L178.1 56L179.2 53.8L179.8 53.5L186.2 53.1L193 53L194.3 53.2L195.7 58L196.9 64.5L198.1 67.5L199.1 68.8L201.8 69.5L203 68.8L204.2 67.3L205.8 68.8L207 68.9L208.6 68L209.2 66.6L210.5 66.9L212.2 66.8L212.9 66.2L213.1 65L212.9 62L212 59.5L210.9 54L210.2 52.5L208 45L205.8 35.5L204.1 31L199.8 15.8L196.7 7L195.9 6L194 4.9ZM186.1 22.2L188.2 22.1L190.5 23.2L191.9 24.2L193.8 26.8L194.7 29.8L194.8 33.8L194.5 37L193.6 40.1L189.5 40.5L185.3 40.6L181.2 40.9L180.5 40.6L180.1 40L179.2 37L178.9 33.8L179.1 31L180 27.5L182.2 24.2Z', sw: 32, spineD: 'M166 68L187 7L208 68L171 51L203 51', pts: [[166,68],[187,7],[208,68],[171,51],[203,51]] },
  { id: 'w', d: 'M220.2 5.7L218.8 6.9L217 6L215.8 6.3L214.8 7.2L214 10.1L212.5 7.8L211.2 7.5L210.2 7.8L209.7 8.2L209 10.5L209.9 16L210.7 18.2L211.1 21.5L214.5 36L216.9 48.5L217.6 50.2L220.9 65.2L222.2 68.1L223 68.8L225.2 69.5L227 68.8L229 69.6L230.9 69L232.8 70L234.5 69.9L235.5 69.4L236.9 67.5L243.2 51.8L244.5 49.4L245 49.8L245.6 51.2L249 64.2L251.2 70.6L252.5 71.6L254.2 72L258.2 72.2L259.5 72L261.2 72.6L262.5 72.3L264 72.7L264.8 72.5L266.8 69.8L270.9 59.5L271.2 58L273.8 52L279.1 35.8L279.8 34.5L285.8 18L286.2 15.8L286.9 14.2L286.7 13L285.5 11.9L283.8 11.1L282.2 12L281.2 13.6L281 12.8L281.3 11.2L280.5 10.3L278.5 9.3L276.5 9.9L275.8 8.6L274.2 7.9L273.2 8L272.1 8.8L271 10.7L264.7 29.2L263.9 30.8L259.4 44.8L258.5 45.9L258.1 45.2L257.9 43L257 40.9L254.2 30.7L253.8 28L252.6 25.2L250.8 23.8L249.5 23.7L248.2 24.2L245.8 23.4L243.5 24.1L241.8 23.6L240.4 24.2L239.7 25.2L232.8 41.5L232.2 41.8L231.2 37.8L229.8 29.8L227.7 20L227.1 18.5L225.7 11.2L224.6 8L223.5 6Z', sw: 32, spineD: 'M215 7L228 69L246 27L259 71L282 11', pts: [[215,7],[228,69],[246,27],[259,71],[282,11]] },
  { id: 'it', d: 'M170 77.7L165.2 78L162 78.7L160.9 79.2L160.7 80.5L161.3 82.2L160.3 83.8L161.3 86L160.7 88L161.2 88.8L162.8 89.8L172 89.9L172.5 90.1L171.9 107.5L172.1 120L172.7 120.8L173.8 121.3L175.5 121.2L176.8 121.8L177.5 121.8L178.2 121.1L179.5 121.2L180.5 120.4L181.8 121L183 121.1L184 120.2L184.6 115.8L184.2 90.2L185.2 89.7L194.2 89.6L196.5 88.9L196.8 88.2L197.1 85.5L196.8 83.5L197.3 82.5L196.7 81.2L196.8 79.2L195.5 78L193.5 77.7ZM147.5 78.9L146.2 79.9L145 79.1L144.2 79.1L143 80.2L142.8 81L143 107.2L144 120L145.2 121.7L146 121.8L147.2 121.2L149.2 121.9L150.2 121.7L152.2 120.3L153.2 121L155 120.8L155.5 120.2L155.9 118.8L155.4 88.5L154.8 80L153.8 79L152.8 78.9L151.9 79.8L151.5 81L150.5 79.2ZM219.5 84.4L217.5 85L210.1 89L208.9 90.5L209 91.8L209.8 92.2L211.5 91.9L219.8 87.6L221.7 85.5L220.8 84.4ZM114.5 85L113.8 85.8L113.8 87L115.5 88.6L123.2 92.2L125.8 92.7L126.9 92L126.8 90.8L124.8 89.1L115.8 85ZM218.5 97.5L212 98L211.3 98.8L211.2 99.5L212 100.1L213.8 100.6L221.2 100.9L225 100.6L226.8 100.1L227.4 99.2L227.1 98.2L226 97.7ZM113.5 98.7L110 98.9L108.5 99.7L108.1 100.2L108.1 101L108.7 101.8L109.5 102L121.5 101.7L123.5 101.3L124.2 100.5L123.8 99.2L123 98.8ZM209.8 106.7L208.9 107.2L209.1 108.2L212.5 110.8L218.8 113.9L219.9 113.8L220.7 113L220.8 112.2L220 111.2L216.8 109.2L212 107ZM124.8 107.5L120.5 109.4L116.5 111.9L115.4 113.2L115.9 114.5L116.5 114.9L117.8 114.7L124.8 110.8L126.8 108.8L126.9 108.2L126.2 107.5Z', sw: 34, spineD: 'M112 86L126 112L149 79L149 121L161 84L197 84L178 84L178 121L210 86L225 112', pts: [[112,86],[126,112],[149,79],[149,121],[161,84],[197,84],[178,84],[178,121],[210,86],[225,112]] },
  { id: 'r2', d: 'M61 127L53 127.9L45.5 129.9L40.5 132L38 133.8L37.5 134.5L37.8 135.8L39 136.5L39.8 136.6L41.2 136L42 136.2L38.9 138L38 139L37.9 139.8L39.6 142.2L38.9 143.5L39.5 144.8L41 145.5L42.8 145.1L43.3 145.8L43.9 161.8L44.7 169.5L45.1 180.5L45.9 190L47.1 196L47.5 196.8L48.8 197.3L50.2 197.5L52.5 196.6L54.1 197.8L55.2 198L56 197.7L57 196.8L57.2 194L57.9 195.5L59.5 196.8L60.5 196.6L62 195.2L62.3 191.5L60.8 174.8L61.2 173.8L62.5 173.3L63.5 173.7L71.9 185.5L79.2 194.7L81.8 196.6L83.2 196.7L84.2 196.2L84.8 195.5L85 193L86.2 193.1L87.2 193.9L88.2 193.8L90 192.5L90.2 191.5L90 189.9L92.8 189.9L93.6 189.5L93.9 188.8L93.8 187.5L92.7 186L78.2 168.6L77.9 167.8L78.1 167.2L81.8 165L84.4 162.5L86.7 159.5L88.7 155.8L89.8 152L90.1 147.8L89.8 143.8L88.7 140L87.8 137.8L85.8 135L82.5 131.8L79.8 129.9L74.5 127.8L68.5 127ZM59.8 141L65.5 140.8L69.4 141.2L71.5 142.2L73.3 143.5L74.6 145.8L74.8 147.2L74.6 150.2L72.9 153.2L71.5 154.8L66.8 157.6L60.2 159.6L59.5 159.4L59.2 158.8L58 142L58.2 141.2Z', sw: 34, spineD: 'M45 131L53 197L45 134L83 139L83 157L58 166L90 193', pts: [[45,131],[53,197],[45,134],[83,139],[83,157],[58,166],[90,193]] },
  { id: 'i2', d: 'M97 121.2L96.1 121.8L96.1 122.8L98.5 124.2L99.5 125.9L100.8 125.8L100.9 124.2L100 122.8L98.8 121.8ZM91.8 125L90.7 125.8L90.7 126.8L93.2 127.2L94.8 128.6L95.8 128.7L96 127.2L95 126L93.2 125ZM117.5 125.2L115.1 126.5L114.2 128L114.4 128.8L115 129L115.8 128.9L118.8 126.8L118.7 125.8ZM103.5 127L101.2 127.8L99.5 128.9L97.2 131.2L95.8 134.2L95.6 137.5L95.9 139.2L98 142.6L101.4 144.8L105.2 145.2L109.5 144.8L112.2 142.9L114 140.5L114.9 138L114.8 133.2L113.8 131.1L112.2 129.2L110.5 127.9L107.8 126.9ZM104.5 150L102.8 151.3L101 150.5L99.1 151L98.3 155.5L98.3 164.8L99.5 190.2L100.2 191.7L102.2 192.6L104.2 192.3L105.8 191.4L107.5 191.9L109.2 191.9L110.8 190.7L113.5 191.4L114.6 190.5L115 189.2L114.7 170L113.8 155.5L113 152L112.5 150.5L111.8 150L110.5 150L108.8 151.1L107.2 149.9Z', sw: 34, spineD: 'M106 192L106 150L105 135L96 123L117 126', pts: [[106,192],[106,150],[105,135],[96,123],[117,126]] },
  { id: 'g', d: 'M146.2 128.5L139.5 129.8L135.2 131.9L132.2 134L128 138.4L125.8 141.5L124 145L122 150L120.8 155L120.1 163.2L120.9 170.5L121.9 174.8L123.9 179.8L126.1 183L128.2 185.5L130.8 187.7L135.5 190.8L142 192.8L145.5 193L150.4 192.8L156.5 190.9L159.5 188.9L163.7 185L166.7 180.5L167 179.2L167.9 177.8L169.8 170.5L170.1 165.5L169.8 160.5L168.5 157.8L167.4 157L163.2 156.7L154.8 156.9L146.2 157.5L145 158.1L144.7 159.2L144.8 160.2L146 161.5L145 162.3L144.3 163.5L144.6 164.5L145.5 165.8L144.9 167.2L145 168.5L146.2 169.4L147.5 169.8L154.8 169.7L155.2 170.2L154.7 172.8L153.5 175L151.2 177.5L149 178.5L146.5 178.7L144.8 178.5L142.2 177.6L140 175.9L138.2 173.5L137.1 171.5L136 168L135.7 160.5L136.1 157L137.1 152.8L139 149L141 146.2L142.2 145L145.2 143L148.8 142.7L151.7 143.2L153.5 144.4L156.8 147.7L158.5 147.9L160.5 146.1L162.5 146.1L163.5 145.5L164.6 144L164.8 142.1L166.5 141.8L167.4 140.5L166.8 138.2L164.8 135.5L162.5 133.2L159.5 131.1L157.2 129.9L153.8 128.9L149.5 128.4Z', sw: 34, spineD: 'M164 139L144 133L126 159L138 187L163 181L164 162L146 163', pts: [[164,139],[144,133],[126,159],[138,187],[163,181],[164,162],[146,163]] },
  { id: 'h', d: 'M209.5 128.9L207.6 130.2L207.3 131.2L206 152.8L205.8 153.5L205 153.9L192 154L191.2 153.6L191.4 135.2L191 131.5L190 130.1L189 129.7L188 129.9L186.5 131.4L185 129.9L182 129.8L181.1 131L180.5 134.4L179.5 130.2L179 129.9L178.3 130L177 131.2L176.1 138.5L175.2 182.2L175.3 186.8L175.9 190L176.4 190.8L180.8 192L182 191.7L184.5 190L187 191.7L190.1 190.8L190.6 190L190.9 188.5L191 170L191.2 168.5L192 168.2L204.2 167.9L205.2 168.1L205.7 168.8L205.3 187.5L205.5 190.2L205.9 191L206.6 191.8L207.8 192.1L208.8 192L209.8 191.2L211 191.8L214 192.2L215.2 191.7L216.2 190.1L217.1 191.5L217.8 191.8L219.2 191.6L220.4 190.5L220.9 187.2L221.6 165.2L222.3 138.2L222 132L221.5 131L220.8 130.6L219.8 130.6L218.5 131.1L217.8 130L217.2 129.7L214.2 129.2L212.8 130.6L211 129.1Z', sw: 32, spineD: 'M183 130L182 192L183 161L214 161L215 130L213 192', pts: [[183,130],[182,192],[183,161],[214,161],[215,130],[213,192]] },
  { id: 't2', d: 'M231.8 129.7L229.2 129.8L227.8 131L227.8 132L228.5 133.2L227 134.3L226.1 137.8L226.9 139L229 140.2L227 141.4L226.7 142.5L227 143.6L228.8 144.5L230 144.8L241.2 145.2L242 146L239 177.5L238.4 190.5L238.6 191.8L239.2 193.2L240.4 193.8L241.5 193.7L243.2 192.3L244 193.8L244.5 194L248.2 194.1L249 193.8L250.2 191.2L250.5 191.2L251.2 193.4L252 193.9L252.8 193.8L253.8 192.8L254.7 190.5L255.7 179.5L256.3 162L257.5 147L258.5 146.2L269.2 146.8L272 146.8L273.5 146.2L274.6 144.5L274.1 143.2L272.8 142.5L273.8 141.6L273.9 140.2L274.9 138.8L274.8 137.5L273.7 136L274.3 133.5L273.8 132.8L272.2 131.9L267.2 131.1L251.5 129.9Z', sw: 34, spineD: 'M227 137L274 139L251 138L246 194', pts: [[227,137],[274,139],[251,138],[246,194]] },
  { id: 'bang', d: 'M307.2 109.5L306.5 110.2L304.9 114L304.5 116L305.2 117L306.2 116.5L307.9 112.8L308.3 110.2L307.8 109.5ZM318 115.7L315.5 117L312.5 119.1L310.2 121L310.2 121.9L311.2 122.4L312.5 122L318.5 117.6L319.2 116.2L318.8 115.8ZM289 121.2L287.3 122.5L285.9 126.8L283.5 138.2L282 144L281.6 148L277.8 168.8L278 170.8L279 171.9L280.2 172.1L281.5 171.4L282 172.8L283 173.7L284 173.7L285.5 172.8L286.4 174L288 174.2L289.6 173.2L292.8 164.5L298.7 145.8L299.1 143.2L300.8 138.8L304 127L303.2 125.5L302.5 125L301.8 125L300.3 126.5L299.8 128.3L299.2 128.7L299 128L299.2 125.2L298.5 123.9L297.2 123.2L295.5 123.4L294.4 122.2L293.5 122.1L292.2 122.8L291.2 124.4L290.7 122L289.8 121.2ZM313.5 127.9L313 128.2L312.7 129L312.8 129.5L313.5 129.9L318.8 129.9L319.7 129.2L319.5 128.4L318.8 127.9ZM279 179L275.2 180.6L272.9 183L271.7 186L271.7 189.5L272.8 192.5L275.1 194.8L278.2 195.8L281.5 195.9L284.5 194.8L286.7 192.5L287.9 190.5L288.7 186.5L287.8 183.6L286.9 182.2L284.6 180L281.8 179Z', sw: 36, spineD: 'M297 122L283 173L280 188L306 112L318 129', pts: [[297,122],[283,173],[280,188],[306,112],[318,129]] }
];

function pointAlongPolyline(pts: [number, number][], progress: number): [number, number] {
  if (pts.length === 0) return [0, 0];
  if (progress <= 0 || pts.length === 1) return pts[0];
  if (progress >= 1) return pts[pts.length - 1];
  let total = 0;
  const lens: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    lens.push(len);
    total += len;
  }
  let target = progress * total;
  for (let i = 0; i < lens.length; i++) {
    if (target <= lens[i] || i === lens.length - 1) {
      const f = lens[i] > 0 ? Math.min(1, Math.max(0, target / lens[i])) : 0;
      return [
        pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f,
        pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f,
      ];
    }
    target -= lens[i];
  }
  return pts[pts.length - 1];
}

function calcOffset(vx: number, vy: number, cx: number, cy: number, maxX: number, maxY: number, falloff: number) {
  const dx = vx - cx;
  const dy = vy - cy;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.001) return 'translate(0, 0)';
  const reach = Math.min(1, dist / falloff);
  const ox = ((dx / dist) * maxX * reach).toFixed(2);
  const oy = ((dy / dist) * maxY * reach).toFixed(2);
  return `translate(${ox}, ${oy})`;
}

export function LogoTitle({ playIntro = false, onComplete }: { playIntro?: boolean; onComplete?: () => void }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const maskStrokeRefs = useRef<(SVGPathElement | null)[]>([]);
  const accentsRef = useRef<SVGGElement>(null);
  const brushCursorRef = useRef<SVGGElement>(null);
  const pupilARef = useRef<SVGGElement>(null);
  const pupilILRef = useRef<SVGGElement>(null);
  const pupilIRRef = useRef<SVGGElement>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!playIntro) {
      maskStrokeRefs.current.forEach(el => el?.setAttribute('stroke-dashoffset', '0'));
      accentsRef.current?.setAttribute('opacity', '1');
      accentsRef.current?.setAttribute('transform', 'scale(1)');
      brushCursorRef.current?.setAttribute('opacity', '0');
      return;
    }

    // Initialize hidden before brush starts painting
    maskStrokeRefs.current.forEach(el => el?.setAttribute('stroke-dashoffset', '104'));
    accentsRef.current?.setAttribute('opacity', '0');
    brushCursorRef.current?.setAttribute('opacity', '0');

    const startMs = performance.now();
    const paintStart = 280; // 0.28s pure paper background first
    const perLetterMs = 175;
    const overlapMs = 25;
    const stepMs = perLetterMs - overlapMs; // ~150ms step -> 11 letters finish at ~2.1s
    const totalLettersEnd = paintStart + (LETTERS.length - 1) * stepMs + perLetterMs;
    const accentsEnd = totalLettersEnd + 360;
    let raf = 0;
    let completed = false;

    const tick = (now: number) => {
      const elapsed = now - startMs;
      let activeBrushPt: [number, number] | null = null;

      for (let i = 0; i < LETTERS.length; i++) {
        const ls = paintStart + i * stepMs;
        const raw = (elapsed - ls) / perLetterMs;
        const p = Math.max(0, Math.min(1, raw));
        // Smooth ease-out stroke speed
        const eased = 1 - (1 - p) * (1 - p);
        const offset = (104 * (1 - eased)).toFixed(2);
        maskStrokeRefs.current[i]?.setAttribute('stroke-dashoffset', p >= 1 ? '0' : offset);
        if (raw >= 0 && raw < 1) {
          activeBrushPt = pointAlongPolyline(LETTERS[i].pts, eased);
        }
      }

      if (activeBrushPt && brushCursorRef.current) {
        brushCursorRef.current.setAttribute('opacity', '1');
        brushCursorRef.current.setAttribute(
          'transform',
          `translate(${activeBrushPt[0].toFixed(1)}, ${activeBrushPt[1].toFixed(1)})`,
        );
      } else {
        brushCursorRef.current?.setAttribute('opacity', '0');
      }

      // Pop in eyes & gold stars right as the last letter finishes!
      const accT = Math.max(0, Math.min(1, (elapsed - (totalLettersEnd - 80)) / 360));
      if (accentsRef.current) {
        accentsRef.current.setAttribute('opacity', accT.toFixed(3));
      }

      if (!completed && elapsed >= accentsEnd) {
        completed = true;
        onCompleteRef.current?.();
      }

      if (elapsed < accentsEnd + 60) {
        raf = window.requestAnimationFrame(tick);
      } else {
        maskStrokeRefs.current.forEach(el => el?.setAttribute('stroke-dashoffset', '0'));
        accentsRef.current?.setAttribute('opacity', '1');
        brushCursorRef.current?.setAttribute('opacity', '0');
        if (!completed) {
          completed = true;
          onCompleteRef.current?.();
        }
      }
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [playIntro]);

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const vx = ((event.clientX - rect.left) / rect.width) * 328;
      const vy = ((event.clientY - rect.top) / rect.height) * 200;

      pupilARef.current?.setAttribute('transform', calcOffset(vx, vy, 187, 33, 4.3, 5.0, 62));
      const iTransform = calcOffset(vx, vy, 105.5, 135, 1.45, 1.75, 52);
      pupilILRef.current?.setAttribute('transform', iTransform);
      pupilIRRef.current?.setAttribute('transform', iTransform);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  return (
    <svg ref={svgRef} className="game-logo-art" viewBox="0 0 328 200" aria-hidden="true">
      <defs>
        <clipPath id="logo-socket-a"><path d={SOCKET_A_D} /></clipPath>
        <clipPath id="logo-eye-il"><ellipse cx="101.9" cy="135.7" rx="2.55" ry="3.05" /></clipPath>
        <clipPath id="logo-eye-ir"><ellipse cx="109.1" cy="134.4" rx="2.55" ry="3.05" /></clipPath>
        {LETTERS.map((item, idx) => (
          <mask
            key={item.id}
            id={`logo-paint-${item.id}`}
            maskUnits="userSpaceOnUse"
            x="-20"
            y="-20"
            width="370"
            height="240"
          >
            <path
              ref={el => { maskStrokeRefs.current[idx] = el; }}
              d={item.spineD}
              fill="none"
              stroke="#ffffff"
              strokeWidth={item.sw}
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={100}
              strokeDasharray="104"
              strokeDashoffset={playIntro ? '104' : '0'}
            />
          </mask>
        ))}
      </defs>

      {LETTERS.map(item => (
        <path
          key={item.id}
          fill="#141414"
          fillRule="evenodd"
          d={item.d}
          mask={`url(#logo-paint-${item.id})`}
        />
      ))}

      <g ref={accentsRef} opacity={playIntro ? '0' : '1'}>
        <path fill="#efcd6c" d={GOLD_D} />
        <path fill="#141414" fillRule="evenodd" d={STARS_INK_D} />

        <g clipPath="url(#logo-socket-a)">
          <g ref={pupilARef} transform="translate(2.1, 1.2)">
            <ellipse cx="187" cy="33" rx="4.3" ry="5.4" fill="#141414" />
            <circle cx="189" cy="31.3" r="1.05" fill="#faf6eb" />
          </g>
          <rect x="177.5" y="21" width="18.7" height="0" fill="#141414">
            <animate
              attributeName="height"
              dur="3.4s"
              repeatCount="indefinite"
              keyTimes="0;0.24;0.26;0.278;0.302;0.32;1"
              values="0;0;11;21;21;10;0"
            />
          </rect>
        </g>

        <ellipse cx="101.9" cy="135.7" rx="2.55" ry="3.05" fill="#faf6eb" />
        <ellipse cx="109.1" cy="134.4" rx="2.55" ry="3.05" fill="#faf6eb" />
        <g clipPath="url(#logo-eye-il)">
          <g ref={pupilILRef} transform="translate(0.7, -0.2)">
            <ellipse cx="101.9" cy="135.7" rx="1.55" ry="1.75" fill="#141414" />
            <circle cx="102.45" cy="135.05" r="0.42" fill="#faf6eb" />
          </g>
        </g>
        <g clipPath="url(#logo-eye-ir)">
          <g ref={pupilIRRef} transform="translate(0.7, -0.2)">
            <ellipse cx="109.1" cy="134.4" rx="1.55" ry="1.75" fill="#141414" />
            <circle cx="109.65" cy="133.75" r="0.42" fill="#faf6eb" />
          </g>
        </g>
        <rect x="98.5" y="130.6" width="14.3" height="0" fill="#141414">
          <animate
            attributeName="height"
            dur="4.3s"
            repeatCount="indefinite"
            keyTimes="0;0.40;0.418;0.435;0.456;0.472;0.78;0.798;0.818;0.838;0.856;0.878;0.896;1"
            values="0;0;4.8;9.2;9.2;4.5;0;9.2;9.2;0;9.2;9.2;0;0"
          />
        </rect>
      </g>

      <g ref={brushCursorRef} opacity="0" pointerEvents="none">
        <g transform="rotate(-34)">
          <path d="M0 0 L4.5 -10 L-3.5 -10 Z" fill="#141414" />
          <rect x="-4" y="-34" width="8" height="24" rx="2.5" fill="#efcd6c" stroke="#141414" strokeWidth="1.8" />
          <rect x="-4" y="-14" width="8" height="4.5" fill="#ffffff" stroke="#141414" strokeWidth="1.5" />
        </g>
      </g>
    </svg>
  );
}
