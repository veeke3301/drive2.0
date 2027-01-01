"""Generate the mobile Pages report from physics.py and physics-drive.py output."""
from pathlib import Path
import json,shutil,sys
data,shots,folder=map(Path,sys.argv[1:4])
rows=json.loads(data.read_text())
assert len(rows)==15
folder.mkdir(parents=True,exist_ok=True)
for shot in ['straight','change','slide','recover','subaru','settings']:
    shutil.copyfile(shots/(shot+'.jpg'),folder/(shot+'.jpg'))
(folder/'results.json').write_text(json.dumps(rows,separators=(',',':')))
html="""<!doctype html>
<html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>DRIVE 2.0 · Замеры 0.9.0</title>
<style>
*{box-sizing:border-box}body{margin:auto;padding:28px 16px 70px;max-width:980px;background:#101419;color:#f5f7fa;font:16px/1.5 system-ui,sans-serif}
a{color:#a6d3ff;text-underline-offset:4px}small{color:#9bc8ff;letter-spacing:1.6px;font-weight:650}h1{font-size:clamp(34px,6vw,66px);margin:8px 0;letter-spacing:-.05em;line-height:1.1}h2{font-size:22px;margin:32px 0 12px}
p,figcaption{color:#c6d0dc;max-width:78ch}figure{margin:0}img{border-radius:14px;width:100%;display:block}figcaption{font-size:14px;margin:7px 0 10px}
nav,.pick{display:flex;gap:12px;flex-wrap:wrap;margin:20px 0;align-items:center}nav a:first-child{background:#a7d2ff;color:#081727;font-weight:750;border-radius:24px;padding:10px 20px;text-decoration:none}
section{background:#1b222a;border:1px solid #354150;border-radius:18px;padding:14px 18px}
select{font:inherit;background:#273545;border:1px solid #647c96;color:white;padding:10px;border-radius:10px;width:100%;margin-top:5px}
label{flex:1;min-width:145px;color:#b9c9dd;font-size:15px}
table{width:100%;font-size:clamp(13px,2.4vw,16px);font-variant-numeric:tabular-nums;border-collapse:collapse}
th,td{text-align:right;border-bottom:1px solid #36424f;padding:11px 2px}th:first-child,td:first-child{text-align:left;width:53%}td:last-child{color:#96ebce;font-weight:700}
.gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(345px,100%),1fr));gap:12px}
svg{display:block;width:100%;background:#121920;border-radius:10px}#legend{font-size:14px}#legend b{color:#96ebce}#legend span{color:#ffb581}
</style>
<small>DRIVE 2.0　/　0.9.0</small><h1>Physics Reborn</h1>
<p>435 заездов в Chromium. Сравните результат одинаковых нажатий в пяти режимах. «Классика» совпала с исходной версией 0.8.6a во всех 87 контрольных заездах.</p>
<nav><a href="../?v=90">Играть</a><a href="../download.html?v=90">Скачать игру</a><a href="results.json" download>Все замеры</a></nav>
<figure><a href="change.jpg"><img src="change.jpg" alt="BMW E34 перестраивается на пустынном шоссе"></a><figcaption>Перестроение с кнопками на экране. Кадры сняты в облачном Chromium с программным WebGL. Производительность Astra здесь не измерялась.</figcaption></figure>
<h2>Сравнение с 0.8.6a</h2>
<section>
<div class="pick">
<label>Автомобиль<select id="car"><option>BMW E34</option><option>Toyota Chaser</option><option>Subaru Impreza</option></select></label>
<label>Режим<select id="mode"><option>Комфорт</option><option>Спорт</option><option>Симулятор</option><option>Дрифт</option></select></label>
<label>Шоссе, км/ч<select id="speed"><option>150</option><option selected>200</option><option>250</option></select></label>
</div>
<table><thead><tr><th>Показатель</th><th>Классика</th><th id="current"></th></tr></thead><tbody></tbody></table>
<h2>Угол заноса при перекладке</h2>
<svg viewBox="0 0 540 176" role="img" aria-label="Изменение угла скольжения между двумя рывками ручника">
<path d="M46 20H515 M46 88H515 M46 156H515" stroke="#424f60" fill="none"/>
<g fill="#c6d0dc" font-size="12"><text x="5" y="24">90°</text><text x="5" y="92">0°</text><text x="5" y="160">−90°</text><text x="47" y="171">0,1 с</text><text x="480" y="171">3,2 с</text></g>
<polyline id="old" stroke="#ffb581" fill="none" stroke-width="2.6"/><polyline id="next" stroke="#96ebce" fill="none" stroke-width="2.6"/>
</svg><p id="legend"><span>Классика</span>　/　<b></b></p>
</section>
<h2>Как проводили замеры</h2>
<p>На прямой Пустынного шоссе машина начинает на заданной скорости. Газ 40%, руль влево и вправо по 0,717 с, затем 1,25 с без нажатий на руль. Для перехода в соседнюю полосу нужно сместиться примерно на 3,7 м. Боковая скорость измерена поперёк дороги в конце манёвра.</p>
<p>На аэродроме измерили тормозной путь от 100 до 0,5 км/ч, поворот с 60 км/ч и перекладку с 65 км/ч. На графике показан угол между движением и продольной осью автомобиля каждые 0,1 с. Машина поворачивает, водитель дважды поднимает ручник и меняет направление руля.</p>
<p>Физика работала с шагом 1/120 с. Рендер для численных тестов выключен. Помощники, полиция и трафик отключены. ABS включена только в строках с пометкой ABS. Цифры относятся к игровой модели.</p>
<h2>Кадры из игры</h2>
<div class="gallery"></div>
<script>
const el=k=>document.getElementById(k),fmt=v=>Math.abs(v).toFixed(2).replace('.',',');
function graph(id,group){
 const lines=group.switch.lines;
 el(id).setAttribute('points',lines.map((l,i)=>[46+469*i/(lines.length-1),88-68*l[6]/90].join(',')).join(' '));
}
function update(data){
 const model=el('car').selectedIndex,mode=el('mode'),speed=el('speed').value;
 const old=data['4-'+model],next=data[mode.selectedIndex+'-'+model];
 el('current').textContent=document.querySelector('#legend b').textContent=mode.value;
 const values=[
 ['Смещение на сухом, м',r=>r['lane0_'+speed].x],
 ['Боковая скорость, м/с',r=>r['lane0_'+speed].vx],
 ['Смещение на мокром, м',r=>r['lane1_'+speed].x],
 ['Торможение, м',r=>r.brake00.m],
 ['Торможение с ABS, м',r=>r.brake01.m],
 ['Мокрое с ABS, м',r=>r.brake11.m],
 ['Пик скольжения в повороте, °',r=>r.turn.slip],
 ['Пик крена в повороте, °',r=>r.turn.roll],
 ['Пик заноса с ручником, °',r=>r.handbrake.slip],
 ['После выхода из заноса, °',r=>r.handbrake.endSlip],
 ['Через 10 с разгона, км/ч',r=>r.launch.v]];
 document.querySelector('tbody').innerHTML=values.map(([k,f])=>'<tr><td>'+k+'</td><td>'+fmt(f(old))+'</td><td>'+fmt(f(next))+'</td></tr>').join('');
 graph('old',old);graph('next',next);
}
document.querySelector('.gallery').innerHTML=Object.entries({settings:'Настройки → Заезд → Физика',straight:'BMW E34 на прямой',slide:'Toyota Chaser в заносе',recover:'Chaser после контрруления',subaru:'Поворот из салона Subaru Impreza'}).map(([k,v])=>'<figure><a href="'+k+'.jpg"><img loading="lazy" src="'+k+'.jpg" alt="'+v+'"></a><figcaption>'+v+'</figcaption></figure>').join('');
fetch('results.json').then(r=>r.json()).then(data=>{update(data);document.querySelector('.pick').onchange=()=>update(data)}).catch(()=>{el('current').textContent='Ошибка загрузки'});
</script></html>"""
(folder/'index.html').write_text(html,encoding='utf-8')
