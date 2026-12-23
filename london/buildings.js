import {verified} from './source.js?v=tiles1';

// The remote atlas remains the fallback. A row binds one complete local tile
// to the precise atlas tile whose group IDs and order it preserves.
const index = {path:'buildings.json',bytes:331189};
const digest = '037b818d5ec1b5b98d4174af1b1d0b2bc634e5850a199cc890c710801c825adc';
let catalogue;

// West London uses the uncompressed editor source. Keep the original
// Atlas descriptor available to the worker if verification fails.
const west = {
  "b_1_2": {
    "atlasSha": "32d3f9b21b687d4c7292a77f0f1175660c9f22c3593ea76090b43b484796f0d7",
    "sha": "cb95333215f67202e49d5d227855f0daf0fb9540c545090bf151d80e20faa2b3",
    "bytes": 3145659,
    "groups": 907,
    "profiles": 7707
  },
  "b_1_6": {
    "atlasSha": "0a19fe6bf9f38d8bec91df7963783d458fc7888633f0c5a2b18812e1391a0684",
    "sha": "ef5d8c3a2abb29b4a725c1b9ab539b17559bfb733759f24a8b2855ea701472ff",
    "bytes": 1802649,
    "groups": 793,
    "profiles": 4320,
    "fitBase": true
  },
  "b_0_1": {
    "atlasSha": "1664db67d2cd53787260a982b426e9db15284dc1bbd2c4d4f14776a52a955099",
    "sha": "3ef424fba3544a234cfbed7dd3a323877c11aa15502a53dfc79a326627fa0c1a",
    "bytes": 1231519,
    "groups": 490,
    "profiles": 2863,
    "fitBase": true
  },
  "b_2_5": {
    "atlasSha": "e5c8fb0f6e4d5ac1a74772f7dc1b5efc3b8d0affe456092c1f11760ea8eff787",
    "sha": "a07e299b007e156958cabb407867d5aa70c934b43878d172823e2035c13bb1f9",
    "bytes": 1963758,
    "groups": 734,
    "profiles": 4434,
    "fitBase": true
  },
  "b_0_5": {
    "atlasSha": "f751fede2fa12f4c96d84039df8d5db802823c6b77c8cc7e9fee5543d6a9a0a5",
    "sha": "81cf2bf638ef2887ca2567bf82dc9998a58992730a13aa10526c2d8bc3dfeb52",
    "bytes": 1034243,
    "groups": 641,
    "profiles": 2521,
    "fitBase": true
  },
  "b_2_2": {
    "atlasSha": "4f1e221bc41da276d6529511bf00f2b936fe985ed4a508d6d71694365d72f0e2",
    "sha": "bc87f6a0ff0ff7f53c565b2b78ef12e3b0dbba9b7ebb237fa28931016e07abb9",
    "bytes": 2481266,
    "groups": 764,
    "profiles": 5620,
    "fitBase": true
  },
  "b_0_7": {
    "atlasSha": "6307962a6553a6c04ad5e336273212d64e878eb3900d64c647a69a774246d4a8",
    "sha": "58909101a1d1622a2ff247fdc255a1a5ed5e2167c365bc4a2a19c23c18ad1ce2",
    "bytes": 2001116,
    "groups": 1412,
    "profiles": 5017,
    "fitBase": true
  },
  "b_2_3": {
    "atlasSha": "7a2c3da7db7b7bfdd049a1edeb8d416de6d2a2641af4cdbbd05cda5966fbcd37",
    "sha": "1a5f6f41bffb8eced0c6638cd33559e57daa5766c47bd9a032ac3ed00055b87f",
    "bytes": 2485445,
    "groups": 1298,
    "profiles": 5796,
    "fitBase": true
  },
  "b_1_3": {
    "atlasSha": "d65df264c57ad1837f77900ef981130ea9a284ef4c5369278993816f111536ea",
    "sha": "5e72d28a92cf942f02eddb2c8c09a51a9e9a501cf128cf3d2b07ae5262658ca6",
    "bytes": 2703359,
    "groups": 1401,
    "profiles": 6004,
    "fitBase": true
  },
  "b_6_0": {
    "atlasSha": "22be853162e700e86538c679857d30147d424ade7ab80b86e8acc83400d6e0c6",
    "sha": "9d2e599f2921d648c396152a8befae9c5b04174a9d41fe04b752140457aecb58",
    "bytes": 3143964,
    "groups": 1143,
    "profiles": 7681,
    "fitBase": true
  },
  "b_1_5": {
    "atlasSha": "484b86833bc3557c31ba077e5f8d88a4b43701905c997ce5ddb40a24a2fc9fa9",
    "sha": "8466259d1bba3c93e5d91c223fa6ab9b09dce8ba652f6a7370f4d30d7e330503",
    "bytes": 428575,
    "groups": 154,
    "profiles": 915,
    "fitBase": true
  },
  "b_3_3": {
    "atlasSha": "5aa32c362f3e53537efe02fa38df6ccd7e31ddc7f155dde701783971bb4f52c7",
    "sha": "2ae145fa53641d8cb31bbc2cb829c090e18b3953bb4b6756cf161197c25cf45b",
    "bytes": 1324539,
    "groups": 859,
    "profiles": 3049,
    "fitBase": true
  },
  "b_7_0": {
    "atlasSha": "ffbb95fdeecb504b079672e0870a7c21aa990a212dfd2bbb7d312cda3e899dac",
    "sha": "7354afa589cb74014be0f1de1e314b0e3ca55f2232327116008c9f1300eeb032",
    "bytes": 1998622,
    "groups": 586,
    "profiles": 4768,
    "fitBase": true
  },
  "b_2_0": {
    "atlasSha": "4a1f7cf740a22f274903bba7b0cea7cafb37129a8db4b4136b6281b8e62b4b6d",
    "sha": "f4b66c208c69c099955e0ddd79e0c5b6c27e669cfc0c2e5349bf4f5783e07d6d",
    "bytes": 751059,
    "groups": 463,
    "profiles": 1861,
    "fitBase": true
  },
  "b_0_6": {
    "atlasSha": "e928f444aaf15dc861eb1d6550fbb87cc1bc323b8c894a4d082252d969b7c0a7",
    "sha": "309292eb5d16cd9db4048d992a72627785d7deb131b4698a682a839bfa93a079",
    "bytes": 861866,
    "groups": 467,
    "profiles": 2098,
    "fitBase": true
  },
  "b_4_0": {
    "atlasSha": "62c933f6b59690506d0cfaefb48b990658a39777382bce8128c50970186f5991",
    "sha": "38fc160a9705124a56b3214c2e3b3079c8938a4fdb52c0805f53a82e479b87d2",
    "bytes": 3142365,
    "groups": 1946,
    "profiles": 7935,
    "fitBase": true
  },
  "b_2_7": {
    "atlasSha": "57e2d7a3f3142f39b2410872ee108ef250c2937e08a0a4ff3eb756b75272a4b8",
    "sha": "8221a2227a7c7b5a956d68de73f97057f34b637c2cc29de6fcd3565e34378d3c",
    "bytes": 3144370,
    "groups": 2611,
    "profiles": 7977,
    "fitBase": true
  },
  "b_1_7": {
    "atlasSha": "9d1f5d826b85c5e83a3e3a07a72e52a4cd7121b25d621e9c1dc622576777f3dd",
    "sha": "9766bfd062d4d4ba9e6239f9a99a7b21e394ca18bc9cdf3695a54b92ff1560a6",
    "bytes": 2980453,
    "groups": 1779,
    "profiles": 7677,
    "fitBase": true
  },
  "b_2_1": {
    "atlasSha": "c1b3578d6824af1cb1edfb8abdf3f6735017321450a648c845c7427183d19338",
    "sha": "31f7a4931a1f250feae06da4a1a4e24e80fcfe2ed6d804f9f2f81c394ed8fb00",
    "bytes": 1650899,
    "groups": 1207,
    "profiles": 4260,
    "fitBase": true
  },
  "b_3_6": {
    "atlasSha": "37a72783b03985c286c527ab490fe615a5c6d47ee330744a2a95f039bbcfc95d",
    "sha": "6eb508961b0c6822ee178dc4a71c9d501440194d570d653e233b3f14b2b1c4b3",
    "bytes": 3145158,
    "groups": 3832,
    "profiles": 9239,
    "fitBase": true
  },
  "b_2_4": {
    "atlasSha": "3af231f8202b1a64fe66b79249ce7366937f1993db8db13e0582136bf2ababc0",
    "sha": "8db07638c621a32957214ad65fa9c9971fa1ac93fbb9400c1d741501835a0461",
    "bytes": 209151,
    "groups": 388,
    "profiles": 552
  }
};

export async function buildingJob(original) {
  if (original.status==='core' && original.kind==='buildings') {
    const entry = west[original.id];
    if (!entry || original.sha!==entry.atlasSha || original.groups!==entry.groups) return original;
    const file = {path:'../scenes/'+original.id+'/scene.js',bytes:entry.bytes};
    return {...original,file,sha:entry.sha,profiles:entry.profiles,fitBase:entry.fitBase===true};
  }
  if (original.status!=='base' || original.kind!=='buildings') return original;
  if (!catalogue) catalogue = verified(index,digest).then(JSON.parse).catch(error => {
    catalogue = null;
    throw error;
  });
  const tile = (await catalogue)[original.id];
  if (!tile || tile.atlasSha!==original.sha) return original;
  // Keep the viewer's visibility claims. Only the source hash and number
  // of building profiles change between these two versions of the tile.
  const file = {path:'buildings/'+original.id+'/scene.js.gz',gzip:true,bytes:tile.bytes};
  return {...original,file,sha:tile.sha,profiles:tile.profiles};
}
