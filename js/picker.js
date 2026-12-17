/*
 * Choose-or-create screen for index.html. Uses DR.characters only; never touches the
 * campaign variables, so a portrait can change without changing any result.
 * The chosen look is kept in the address (#c=v1-...) so it survives a reload and can be shared.
 */
(function () {
  'use strict';
  var C = DR.characters;
  var $ = function (id) { return document.getElementById(id); };
  var current = null, draft = null;

  function svg(traits, size, title) { return C.toSVG(traits, { size: size, title: title }); }
  function same(a, b) { return C.encode(a) === C.encode(b); }
  function setHash(code) { history.replaceState(null, '', code ? '#c=' + code : location.pathname + location.search); }
  function press(btn) {
    document.querySelectorAll('.pick').forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
  }

  // ----- cast of base characters -----
  var cast = $('cast');
  C.BASE.forEach(function (b) {
    var btn = document.createElement('button');
    btn.className = 'pick';
    btn.dataset.id = b.id;
    btn.setAttribute('aria-pressed', 'false');
    btn.innerHTML = svg(b.traits, 160, b.name + ': ' + C.describe(b.traits)) + b.name + '<small>' + C.rarity(b.traits).label + '</small>';
    btn.onclick = function () { chooseBase(b); };
    cast.appendChild(btn);
  });
  document.querySelectorAll('[data-portrait]').forEach(function (btn) {
    btn.onclick = function () {
      current = { id: btn.dataset.portrait, name: btn.textContent.trim(), img: btn.querySelector('img').getAttribute('src') };
      press(btn); setHash(''); renderMe();
    };
  });

  function chooseBase(b) {
    current = { id: b.id, name: b.name, traits: b.traits };
    draft = Object.assign({}, b.traits);
    press(cast.querySelector('[data-id="' + b.id + '"]'));
    setHash(C.encode(b.traits));
    renderMe();
  }

  function renderMe() {
    var av = $('avatar');
    if (current.traits) av.innerHTML = svg(current.traits, 48, current.name);
    else av.innerHTML = '<img src="' + current.img + '" alt="">';
    $('myname').textContent = current.name;
  }

  // ----- tabs -----
  function tab(which) {
    ['choose', 'create'].forEach(function (k) {
      $(k).hidden = k !== which;
      $('tab-' + k).setAttribute('aria-selected', String(k === which));
      $('tab-' + k).setAttribute('aria-pressed', String(k === which));
    });
    if (which === 'create') {
      if (!draft) draft = Object.assign({}, (current && current.traits) || C.BASE[0].traits);
      build([]);
    }
  }
  $('tab-choose').onclick = function () { tab('choose'); };
  $('tab-create').onclick = function () { tab('create'); };

  // ----- builder -----
  var controls = $('controls');
  C.categories.forEach(function (cat) {
    var row = document.createElement('div');
    row.className = 'ctl';
    row.innerHTML = '<span>' + cat.label + '</span><button aria-label="Previous ' + cat.label + '">‹</button><output id="out-' + cat.id + '"></output><button aria-label="Next ' + cat.label + '">›</button>';
    var btns = row.querySelectorAll('button');
    btns[0].onclick = function () { step(cat, -1); };
    btns[1].onclick = function () { step(cat, 1); };
    controls.appendChild(row);
  });

  function step(cat, dir) {
    var list = cat.traits, i = list.findIndex(function (t) { return t.id === draft[cat.id]; });
    var next = list[(i + dir + list.length) % list.length];
    var wanted = Object.assign({}, draft);
    wanted[cat.id] = next.id;
    var r = C.resolve(wanted, cat.id);
    draft = r.traits;
    build(r.notes);
  }

  function build(notes) {
    $('preview').innerHTML = svg(draft, 512, 'Your character: ' + C.describe(draft));
    C.categories.forEach(function (cat) { $('out-' + cat.id).textContent = C.byCat[cat.id][draft[cat.id]].label; });
    var r = C.rarity(draft);
    $('meta').innerHTML = '<b>' + r.label + '</b><br>Code ' + C.encode(draft) + '<br>DNA ' + C.dna(draft);
    $('notes').textContent = notes.join('. ');
    var base = C.BASE.filter(function (b) { return same(b.traits, draft); })[0];
    current = base ? { id: base.id, name: base.name, traits: base.traits } : { id: 'custom', name: 'Your character', traits: Object.assign({}, draft) };
    press(base ? cast.querySelector('[data-id="' + base.id + '"]') : null);
    setHash(C.encode(draft));
    renderMe();
  }

  function fromSeed(seed) {
    draft = C.generate(seed);
    build(['Built from seed “' + seed + '”']);
  }
  $('from-seed').onclick = function () { fromSeed($('seed').value.trim() || 'houston'); };
  $('seed').onkeydown = function (e) { if (e.key === 'Enter') $('from-seed').onclick(); };
  $('shuffle').onclick = function () {
    var a = new Uint32Array(1); crypto.getRandomValues(a);
    $('seed').value = a[0].toString(36);
    fromSeed($('seed').value);
  };
  $('png').onclick = function () {
    C.rasterize(C.toSVG(draft, { size: 2048 }), 2048).then(function (url) {
      var a = document.createElement('a');
      a.href = url; a.download = 'character-' + C.encode(draft) + '.png';
      document.body.appendChild(a); a.click(); a.remove();
    });
  };

  // ----- start -----
  var m = /c=(v\d+-[0-9a-z]+)/.exec(location.hash), saved = m && C.decode(m[1]);
  if (saved) {
    var base = C.BASE.filter(function (b) { return same(b.traits, saved); })[0];
    if (base) chooseBase(base);
    else { draft = saved; tab('create'); }
  } else chooseBase(C.BASE[0]);
})();
