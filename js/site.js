function initPage(){
var d=document,$=function(s,r){return [].slice.call((r||d).querySelectorAll(s))};
// メニュー
var b=d.querySelector('.menu'),g=d.getElementById('gnav');
b.addEventListener('click',function(){var o=g.classList.toggle('open');b.setAttribute('aria-expanded',o);d.body.style.overflow=o?'hidden':''});
d.addEventListener('keydown',function(e){if(e.key==='Escape'&&g.classList.contains('open'))b.click()});
// 表示アニメーション：全ページ共通で同じ要素に付ける
var t=$('main .sec>*, main .phead, main .duo>*, main .a-hero>*, main .a-pics>*, main .post>*, main .cta .wrap, main .cards>li, main .acts>li, main .frogs>li').filter(function(x){return !x.matches('.cards,.acts,.frogs,.yr')});
t.forEach(function(x){x.classList.add('rv')});
if('IntersectionObserver' in window){var io=new IntersectionObserver(function(a){a.forEach(function(e){if(e.isIntersecting||e.boundingClientRect.top<0){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:0,rootMargin:'0px 0px -8% 0px'});t.forEach(function(x){io.observe(x)})}else t.forEach(function(x){x.classList.add('in')});
// 活動報告の絞り込み
$('.tabs button').forEach(function(x){x.addEventListener('click',function(){
$('.tabs button').forEach(function(y){y.setAttribute('aria-pressed',y===x)});
$('.yr').forEach(function(y){var n=0;$('.card',y).forEach(function(c){c.hidden=!!x.dataset.f&&c.dataset.cat!==x.dataset.f;if(!c.hidden)n++;c.classList.add('in')});y.hidden=!n})})});
// 生まれ年からカエルを表示（早見表の並びは9年周期。1937年が火カエル）
var y=d.getElementById('fy');if(y){var s=d.getElementById('fs'),o=d.getElementById('fo'),N=['hi','yama','oasis','ten','chikyu','kaze','kaminari','tani','mizu'];
var f=function(){var v=+y.value-(s.checked?1:0),l=d.getElementById(N[(v-1937)%9]);o.innerHTML='';o.appendChild(l.querySelector('img').cloneNode());var p=d.createElement('div'),h=d.createElement('b');h.textContent=l.dataset.name;p.appendChild(h);var q=d.createElement('p');q.innerHTML=l.querySelector('p').innerHTML;p.appendChild(q);o.appendChild(p)};
y.addEventListener('change',f);s.addEventListener('change',f);d.getElementById('picker').addEventListener('submit',function(e){e.preventDefault()});f()}
}
// 仮ページ用：1つのHTMLの中でページを切り替える
(function(){
var app=document.getElementById('app'),to='',packs={};
function photo(x){var n=x.dataset.p;packs[n]=packs[n]||fetch('photos-'+n+'.json').then(function(r){return r.json()});
packs[n].then(function(d){var a=x.dataset.src?'src':'srcset';x[a]='data:image/webp;base64,'+d[x.dataset[a]]}).catch(function(){delete packs[n]})}
document.addEventListener('click',function(e){var a=e.target.closest('a[href^="#"]');if(!a)return;to=a.dataset.to||'';if(a.getAttribute('href')===location.hash||(a.hash==='#home'&&!location.hash)){e.preventDefault();go()}});
function go(){
var k=location.hash.slice(1),p=document.getElementById('p-'+(k||'home'));
if(!p){var x=k&&document.getElementById(k);if(x){x.scrollIntoView();return}p=document.getElementById('p-home')}
document.body.className=p.dataset.class;document.body.style.overflow='';app.replaceChildren(p.content.cloneNode(true));
var f=document.getElementById('form_submit_button');
if(f)f.addEventListener('click',function(){if(!document.getElementById('pv'))f.insertAdjacentHTML('afterend','<p id="pv" class="note">デザイン案のため、送信されません。</p>')});
[].forEach.call(app.querySelectorAll('[data-p]'),photo);
initPage();
var y=document.getElementById('fy');if(y)Promise.all(Object.values(packs)).then(function(){y.dispatchEvent(new Event('change',{bubbles:true}))});fitLines();
var t=to&&document.getElementById(to);to='';if(t)t.scrollIntoView({behavior:'instant'});else scrollTo({top:0,behavior:'instant'})}
addEventListener('hashchange',go);go();
})();
