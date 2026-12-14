// Seeded random numbers (mulberry32) and small helpers. One job: deterministic chance.

// mulberry32: a tiny seeded PRNG. Same seed, same stream, every run.
function mcRandom(seed) {
  var a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick one element of an array with the seeded stream.
function mcPick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// An integer in [min, max] with the seeded stream.
function mcInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Shuffle a copy of an array in place, seeded.
function mcShuffle(rng, arr) {
  for (var i = arr.length - 1; i > 0; i -= 1) {
    var j = Math.floor(rng() * (i + 1));
    var tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}
