// Jouluteema hahmolle: tonttulakki ja kaulahuivi. Päälle ja pois asetuksista ("Joulu") tai config.js: asetukset.joulu.
// Vaatteet kiinnitetään hahmon luihin, joten ne liikkuvat pään mukana. Itse hahmomalliin ei kosketa,
// joten teeman voi poistaa kokonaan poistamalla tämän tiedoston ja sen kutsun avatar.js:stä.
import * as THREE from 'three';

const PUNAINEN = 0xe0202c, VALKOINEN = 0xfff8ee, VIHREA = 0x1f9e4b;

// Mitat ovat hahmon omissa metreissä pään ja kaulan luista mitattuna: y = ylös, +z = kasvojen suunta.
export function pueJoulu(luut) {
  const m = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 });
  const puna = m(PUNAINEN), valk = m(VALKOINEN), vihrea = m(VIHREA);
  const osa = (ryhma, geo, mat, x, y, z) => {
    const o = new THREE.Mesh(geo, mat);
    o.position.set(x, y, z); o.castShadow = true; o.frustumCulled = false;
    ryhma.add(o); return o;
  };

  // Lakki: kartio, jonka kärki taipuu sivulle, valkoinen reunus ja tupsu
  const lakki = new THREE.Group();
  const k = 0.36, geo = new THREE.CylinderGeometry(0.025, 0.215, k, 28, 10), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / k + 0.5;                 // 0 = reuna, 1 = kärki
    p.setX(i, p.getX(i) + 0.2 * t * t); p.setY(i, p.getY(i) - 0.1 * t * t);
  }
  geo.computeVertexNormals();
  osa(lakki, geo, puna, 0, k / 2, 0);
  const reuna = osa(lakki, new THREE.TorusGeometry(0.212, 0.045, 14, 36), valk, 0, 0, 0);
  reuna.rotation.x = Math.PI / 2;
  osa(lakki, new THREE.SphereGeometry(0.062, 18, 14), valk, 0.215, k - 0.1, 0);
  lakki.scale.z = 0.84;                            // pää on sivulta kapeampi kuin edestä
  lakki.position.set(0, 0.285, -0.01); lakki.rotation.x = -0.12;
  luut.Paa.add(lakki);

  // Kaulahuivi: rengas ja kaksi riippuvaa päätä selkäpuolella, koska kamera on hahmon takana
  const huivi = new THREE.Group();
  const rengas = osa(huivi, new THREE.TorusGeometry(0.125, 0.048, 14, 32), vihrea, 0, 0.03, 0);
  rengas.rotation.x = Math.PI / 2;
  for (const [x, kulma, pituus] of [[0.03, 0.12, 0.2], [0.09, 0.4, 0.15]]) {
    const paa = new THREE.Group();
    paa.position.set(x, 0.02, -0.15); paa.rotation.set(0.1, 0, kulma);
    osa(paa, new THREE.BoxGeometry(0.075, pituus, 0.03), vihrea, 0, -pituus / 2, 0);
    osa(paa, new THREE.BoxGeometry(0.077, 0.035, 0.032), valk, 0, -pituus + 0.03, 0);
    huivi.add(paa);
  }
  luut.Kaula.add(huivi);
  return [lakki, huivi];
}
