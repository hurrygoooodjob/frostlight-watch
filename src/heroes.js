/* Painted figures for the bridge concept still. Positive Z is the line of aim. */
window.makeBridgeHero = function makeBridgeHero(THREE, kind) {
  const group = new THREE.Group();
  const tip = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  const materials = new Map();
  const palette = {
    leather: '#3a2830', skin: '#ffceab', cheek: '#d9a382',
    steel: '#bdd6e6', edge: '#edf7fc', night: '#152c50', cobalt: '#25599b',
    blue: '#3889bd', ice: '#73deff', glow: '#c9f9ff',
    amber: '#c98b42', gold: '#f8ce70', light: '#fff5bb',
    blonde: '#ffc95c', honey: '#c78634', pearl: '#edeadf'
  };
  const v = (a) => new THREE.Vector3(...a);

  function mesh(geometry, pigment, emission = 0) {
    const key = pigment + '/' + emission;
    if (!materials.has(key)) {
      const color = palette[pigment] || pigment;
      materials.set(key, new THREE.MeshStandardMaterial({
        color, flatShading: true, roughness: .86, metalness: .04,
        emissive: color, emissiveIntensity: emission, side: THREE.DoubleSide
      }));
    }
    const part = new THREE.Mesh(geometry, materials.get(key));
    part.castShadow = true;
    part.receiveShadow = true;
    group.add(part);
    return part;
  }
  function oval(center, radii, pigment, emission = 0) {
    const part = mesh(new THREE.SphereGeometry(1, 9, 6), pigment, emission);
    part.position.copy(v(center));
    part.scale.copy(v(radii));
    return part;
  }
  function rod(a, b, r0, r1, color, emission = 0, sides = 7) {
    const start = v(a), end = v(b);
    const dir = end.clone().sub(start);
    const part = mesh(new THREE.CylinderGeometry(r1, r0, dir.length(), sides), color, emission);
    part.position.copy(start).lerp(end, .5);
    part.quaternion.setFromUnitVectors(up, dir.normalize());
    return part;
  }
  function panel(tris, pigment, emission = 0) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
    geo.computeVertexNormals();
    return mesh(geo, pigment, emission);
  }
  // Longitudinal rings make the tunic, chest and flared hem read as garments.
  function garment(rings, pigment, sides = 8) {
    const points = rings.map(([y, rx, rz, z = 0]) =>
      Array.from({length: sides}, (_, i) => {
        const a = Math.PI * 2 * i / sides + Math.PI / sides;
        return [Math.sin(a) * rx, y, Math.cos(a) * rz + z];
      }));
    const tris = [];
    for (let k = 0; k < points.length - 1; k++) {
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        tris.push(points[k][i], points[k][j], points[k+1][i],
          points[k][j], points[k+1][j], points[k+1][i]);
      }
    }
    return panel(tris, pigment);
  }
  function arms(shoulder, elbow, hand, upper, lower, cuff) {
    rod(shoulder, elbow, .115, .099, upper);
    rod(elbow, hand, .11, .076, lower);
    const wrist = v(elbow).lerp(v(hand), .78).toArray();
    rod(wrist, hand, .105, .09, cuff);
    oval(hand, [.102, .093, .108], 'skin');
  }
  function legs(lux) {
    const upper = lux ? '#38466a' : 'night';
    const lower = lux ? 'steel' : 'leather';
    for (const side of [-1, 1]) {
      const z = side * .12;
      const hip = [side*.18, 1.03, .02];
      const knee = [side*.235, .60, z+.07];
      const ankle = [side*.305, .15, z];
      rod(hip, knee, .145, .11, upper);
      rod(knee, ankle, .135, .105, lower);
      rod(knee, [side*.24,.52,z+.06], .15, .14, lux ? 'gold' : 'blue');
      oval([ankle[0], .105, z+.076], [.145,.115,.20], lower);
    }
  }
  function face(lux) {
    const hair = lux ? 'blonde' : 'edge';
    oval([0,2.10,.01],[.33,.38,.30],'skin');
    oval([0,2.26,-.045],[.343,.24,.322],hair);
    oval([0,2.08,.306],[.045,.057,.042],'cheek');
    for (const s of [-1,1]) {
      oval([s*.137,2.16,.281],[.044,.026,.021], lux ? 'cobalt' : 'night');
      rod([s*.294,2.29,.08],[s*.29,1.90,.21],.077,.037,hair);
      rod([s*.29,1.90,.21],[s*.255,1.77,.21],.042,.008,hair);
    }
    if (lux) {
      // Asymmetrical swept fringe and full locks around the gold headband.
      rod([-.12,2.48,.08],[.18,2.21,.27],.16,.025,'blonde');
      rod([-.24,2.35,.1],[-.18,2.18,.265],.09,.02,'light');
      oval([0,2.06,-.245],[.36,.37,.182],'honey');
      for (const s of [-1,1]) {
        rod([s*.27,2.22,-.13],[s*.34,1.85,-.20],.14,.09,'blonde');
        rod([s*.34,1.85,-.20],[s*.42,1.64,-.18],.095,.006,'gold');
      }
      oval([-.06,2.36,-.01],[.354,.061,.319],'gold');
    } else {
      // A shaped hood with an open face; the blue seam traces its peaked arch.
      const rim = [[-.31,1.91,.14],[-.36,2.26,.18],[-.25,2.45,.23],
        [0,2.585,.26],[.25,2.45,.23],[.36,2.26,.18],[.31,1.91,.14]];
      const back = [[-.30,1.87,-.24],[-.39,2.24,-.26],[-.26,2.46,-.23],
        [0,2.51,-.30],[.26,2.46,-.23],[.39,2.24,-.26],[.30,1.87,-.24]];
      const tris = [];
      for (let i=0;i<rim.length-1;i++) {
        tris.push(rim[i],back[i],rim[i+1],rim[i+1],back[i],back[i+1],
          back[i],[0,2.15,-.40],back[i+1]);
        rod(rim[i],rim[i+1],.024,.024,'blue');
      }
      panel(tris,'night');
      rod([0,2.48,-.29],[.14,2.27,-.47],.07,.015,'cobalt');
    }
  }
  function cape(lux) {
    const shoulder = [[-.35,1.83,-.06],[0,1.92,-.22],[.35,1.83,-.06]];
    const middle = [[-.40,1.27,-.21],[-.06,1.31,-.48],[.40,1.26,-.24]];
    const hem = lux ? [[-.51,.84,-.53],[-.17,.62,-.62],[.41,.83,-.52]] :
      [[-.68,.61,-.78],[-.33,.32,-.93],[.46,.58,-.64]];
    for (let i=0;i<2;i++) {
      panel([shoulder[i],middle[i],shoulder[i+1],shoulder[i+1],middle[i],middle[i+1],
        middle[i],hem[i],middle[i+1],middle[i+1],hem[i],hem[i+1]],
        lux ? (i?'cobalt':'blue') : (i?'night':'cobalt'));
      rod(hem[i],hem[i+1],.028,.022,lux?'gold':'ice');
    }
  }
  function ashe() {
    legs(false);
    cape(false);
    garment([[.76,.385,.25],[1.22,.25,.18],[1.63,.36,.23],[1.79,.31,.17]],'cobalt');
    garment([[1.18,.285,.192],[1.27,.282,.195]],'amber');
    panel([[-.22,1.66,.194],[0,1.38,.232],[.22,1.66,.194]],'edge');
    for (const s of [-1,1]) {
      oval([s*.32,1.75,-.01],[.193,.13,.23],'night');
      rod([s*.30,1.81,.16],[0,1.63,.22],.036,.024,'steel');
    }
    face(false);
    // The arrow is drawn to the cheek, the front arm braced behind the grip.
    const grip = [-.26,1.76,.96], nock = [.11,1.78,.26];
    arms([-.32,1.70,.02],[-.42,1.67,.49],grip,'night','cobalt','steel');
    arms([.31,1.72,.03],[.60,1.73,-.05],nock,'cobalt','night','steel');
    const bow = [[-.70,.96,.68],[-.71,1.10,.90],[-.58,1.36,.94],
      grip,[-.11,2.05,.99],[-.02,2.30,.91],[.06,2.44,.75],[.15,2.57,.71]];
    const widths=[.012,.057,.105,.058,.09,.077,.052,.009];
    for (let i=0;i<bow.length-1;i++) {
      rod(bow[i],bow[i+1],widths[i],widths[i+1],'ice',.39,5);
    }
    rod(bow[0],nock,.012,.009,'glow',.40,4);
    rod(nock,bow[bow.length-1],.009,.012,'glow',.40,4);
    const arrowTip=[-.32,1.77,1.43];
    rod(nock,arrowTip,.025,.021,'glow',.60,5);
    rod([-.28,1.77,1.28],arrowTip,.085,.001,'ice',.64,4);
    tip.position.copy(v(arrowTip));
    // A quiver breaks the cloak silhouette in three-quarter back views.
    rod([.10,1.09,-.38],[.37,1.71,-.32],.085,.12,'leather');
    for (let i=0;i<3;i++) {
      const x=.31+i*.06, y=1.91+i*.045;
      rod([x-.045,1.67,-.34],[x,y,-.36],.014,.014,'amber');
      rod([x-.015,y-.08,-.36],[x,y+.025,-.36],.047,.008,'edge',.06,4);
    }
  }
  function lux() {
    legs(true);
    const upperBodyStart = group.children.length;
    cape(true);
    garment([[.73,.395,.25],[1.20,.245,.18],[1.42,.30,.20],[1.73,.36,.21]],'cobalt');
    garment([[1.22,.268,.198],[1.48,.322,.215],[1.74,.363,.229],[1.80,.26,.17]],'pearl');
    garment([[1.13,.284,.196],[1.21,.272,.194]],'gold');
    panel([[-.185,1.18,.182],[.16,1.18,.19],[.08,.68,.268],
      [-.185,1.18,.182],[.08,.68,.268],[-.18,.77,.251]],'pearl');
    rod([-.16,.78,.256],[.08,.68,.269],.025,.025,'gold');
    for (const s of [-1,1]) {
      oval([s*.33,1.75,-.014],[.207,.126,.22],'gold');
      oval([s*.33,1.80,-.014],[.188,.118,.213],'steel');
      rod([s*.24,1.70,.18],[0,1.51,.22],.038,.023,'gold');
    }
    oval([0,1.57,.232],[.07,.09,.043],'blue',.18);
    face(true);
    // Lean into the shot around the belt, keeping both boots on the stone.
    const pivot = new THREE.Vector3(0,1.12,0);
    const lean = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),.13);
    for (const part of group.children.slice(upperBodyStart)) {
      part.position.sub(pivot).applyQuaternion(lean).add(pivot);
      part.quaternion.premultiply(lean);
    }
    const rear=[.38,1.76,-.48], front=[.32,1.255,1.38];
    const start=v(rear), direction=v(front).sub(start).normalize();
    const staffPoint=(k)=>start.clone().addScaledVector(direction,k).toArray();
    arms([-.31,1.70,.08],[-.18,1.41,.37],staffPoint(.76),'cobalt','steel','gold');
    arms([.32,1.70,.09],[.43,1.51,.43],staffPoint(1.26),'pearl','steel','gold');
    rod(rear,front,.044,.04,'steel');
    for (const length of [.12,.50,1.26,1.65,1.84]) {
      rod(staffPoint(length),staffPoint(length+.08),.062,.062,'gold');
    }
    // Gold double crescent around a floating warm crystal on each end.
    for (const [center,size] of [[0,.17],[v(front).distanceTo(start),.28]]) {
      const sign = center===0 ? -1 : 1;
      const side = new THREE.Vector3(1,0,0).cross(direction).normalize();
      const at=(along,across)=>v(staffPoint(center+along*sign)).addScaledVector(side,across).toArray();
      const jewel=mesh(new THREE.OctahedronGeometry(size*.56),'light',.85);
      jewel.position.copy(v(at(size*.72,0)));
      for (const s of [-1,1]) {
        const points=[at(-size*.15,0),at(size*.24,size*.66*s),
          at(size*.82,size*.86*s),at(size*1.28,size*.44*s)];
        rod(points[0],points[1],.037,.046,'gold',.10);
        rod(points[1],points[2],.046,.036,'gold',.10);
        rod(points[2],points[3],.036,.009,'light',.27);
      }
      if (sign>0) tip.position.copy(v(at(size*.75,0)));
    }
  }

  if (kind === 'ashe') ashe();
  else if (kind === 'lux') lux();
  else throw new Error('Unknown bridge figure: ' + kind);
  group.add(tip);
  return { group, tip };
};
