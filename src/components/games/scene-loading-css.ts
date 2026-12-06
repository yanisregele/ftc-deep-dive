/** Critical CSS is emitted in the document head, before any streamed game HTML.
 * This scene intentionally needs no downloaded image or font to look complete. */
export const sceneLoadingCSS = `
@font-face{font-family:"Dive Pixel";src:url("/game/fonts/VT323-Regular.ttf") format("truetype");font-style:normal;font-weight:400;font-display:swap}
@font-face{font-family:"Dive Display";src:url("/game/fonts/Jersey10-Regular.ttf") format("truetype");font-style:normal;font-weight:400;font-display:swap}
html,body{margin:0;min-height:100%;background:#160b05}
.hive-game{opacity:0;visibility:hidden;transition:opacity .5s ease}
.hive-game[data-revealed="true"]{opacity:1;visibility:visible}
.hive-loader{position:fixed;inset:0;z-index:2147480000;display:grid;place-items:center;overflow:hidden;padding:32px 24px;color:#fff0c7;background:radial-gradient(ellipse at 50% 40%,#663a13 0%,#301a0b 48%,#160b05 100%);font-family:"Dive Pixel",ui-monospace,monospace;text-align:center;opacity:1;visibility:visible;transition:opacity .5s ease,visibility 0s .5s}
.hive-loader[data-phase="ready"]{opacity:0;visibility:hidden;pointer-events:none}
.hive-loader-content{position:relative;width:min(380px,100%);z-index:1}
.hive-loader-kicker{font:400 18px/1.2 "Dive Pixel",ui-monospace,monospace;letter-spacing:5px;margin:0 0 34px;color:#e3ba73}
.hive-loader-robot{width:100px;height:95px;margin:0 auto 22px;filter:drop-shadow(0 6px #180a0a);animation:hive-loader-bob 2.2s ease-in-out infinite}
.hive-loader-robot svg{width:100%;height:100%;display:block;image-rendering:pixelated}
.hive-loader h1{font:400 clamp(46px,8vw,68px)/1 "Dive Display",ui-monospace,monospace;letter-spacing:5px;margin:0 0 16px;color:#fff2cf;text-shadow:3px 3px #24100a}
.hive-loader-status{font-size:21px;line-height:1.3;margin:0 0 22px;min-height:28px;color:#f8deb1}
.hive-loader-progress{appearance:none;display:block;width:100%;height:16px;border:2px solid #9a6b30;border-radius:0;padding:2px;background:#1c120d;overflow:hidden}
.hive-loader-progress::-webkit-progress-bar{background:#1c120d}
.hive-loader-progress::-webkit-progress-value{background:repeating-linear-gradient(90deg,#ffcf75 0 11px,#a9712d 11px 14px);transition:width .18s ease}
.hive-loader-progress::-moz-progress-bar{background:repeating-linear-gradient(90deg,#ffcf75 0 11px,#a9712d 11px 14px)}
.hive-loader-count{display:flex;justify-content:space-between;font:400 18px/1 "Dive Pixel",ui-monospace,monospace;color:#e3ba73;margin:10px 0 0}
.hive-loader-foot{font-size:17px;line-height:1.3;color:#c5a77e;margin:32px 0 0}
.hive-loader-error p{font-size:18px;line-height:1.3;color:#f8d5b9;margin:22px 0 14px}
.hive-loader-error button{appearance:none;width:100%;min-height:48px;padding:10px 18px;border:2px solid #f7bd61;border-bottom:5px solid #9d5c28;border-radius:0;background:#ffcd75;color:#28180e;font:400 23px/1 "Dive Pixel",ui-monospace,monospace;cursor:pointer}
.hive-loader-error button:hover{background:#ffe5a7}
.hive-loader-error button:focus-visible{outline:3px solid #fff4d6;outline-offset:5px}
.hive-loader-art{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.hive-loader-art i{position:absolute;width:clamp(90px,18vw,220px);aspect-ratio:1;background:#a9712d;opacity:.13;clip-path:polygon(25% 0,75% 0,75% 10%,90% 10%,90% 25%,100% 25%,100% 75%,90% 75%,90% 90%,75% 90%,75% 100%,25% 100%,25% 90%,10% 90%,10% 75%,0 75%,0 25%,10% 25%,10% 10%,25% 10%)}
.hive-loader-art i::after{content:"";position:absolute;inset:8px;background:#301a0b;clip-path:inherit}
.hive-loader-art i:nth-child(1){left:-3%;top:9%}.hive-loader-art i:nth-child(2){left:8%;top:48%}.hive-loader-art i:nth-child(3){left:-4%;bottom:-3%}.hive-loader-art i:nth-child(4){right:-3%;top:9%}.hive-loader-art i:nth-child(5){right:8%;top:48%}.hive-loader-art i:nth-child(6){right:-4%;bottom:-3%}
@keyframes hive-loader-bob{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-10px) rotate(2deg)}}
@media(max-height:550px){.hive-loader{padding:18px}.hive-loader-kicker{margin-bottom:14px}.hive-loader-robot{width:64px;height:61px;margin-bottom:12px}.hive-loader h1{font-size:44px;margin-bottom:10px}.hive-loader-status{font-size:18px;margin-bottom:12px}.hive-loader-foot{margin-top:16px}}
@media(prefers-reduced-motion:reduce){.hive-loader-robot{animation:none}.hive-game,.hive-loader{transition:none}.hive-loader-progress::-webkit-progress-value{transition:none}}
`;
