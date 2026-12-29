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
  },
  "b_4_2": {
    "atlasSha": "d4a6c7244e868368abdc8d73b4faf7b8177718a8a530ffc55c0bbd37c333125f",
    "sha": "0a80dcd873d117ee60035f93eeb31a6ba6504b8aae7a3287d247acfa459d867a",
    "bytes": 503255,
    "groups": 1313,
    "profiles": 1327,
    "fitBase": true
  },
  "b_4_3": {
    "atlasSha": "23b260cbbc4792297ff4af2aea94fa5dbc267dbfa555462141b32ddc35e89f9e",
    "sha": "b6e93805c6b57082d9c53405a38647955519aeae62e3c82e8f50be1e908d30a8",
    "bytes": 502898,
    "groups": 1236,
    "profiles": 1300,
    "fitBase": true
  },
  "b_4_4": {
    "atlasSha": "e3daf19a9f298c62995f3e48928e9fa20dc42572e8bc3a2f4b423b524a511320",
    "sha": "1b84e68e3b793f1b4ae5f0ea1599683bf061c0fb2db8fc55ce5d36077a33b2f1",
    "bytes": 700843,
    "groups": 1889,
    "profiles": 2006,
    "fitBase": true
  },
  "b_5_2": {
    "atlasSha": "a7fc14337f2d5b0d1d9bdfade010c963e4ce6657e615d67a839aa92f67234332",
    "sha": "b6d53cf2dff3fb351ce92206a124a0d207d4c93d66fdb465094a0d965ecbc781",
    "bytes": 491760,
    "groups": 1284,
    "profiles": 1316,
    "fitBase": true
  },
  "b_5_3": {
    "atlasSha": "135375e58ae739b3b1789d8f9ff60139d1ab0c8782a218301b539f47935373d5",
    "sha": "3af97566e9d52fdc37bccad2895b0916ff7f7d608e51c62dd53a9484bd8d1474",
    "bytes": 229971,
    "groups": 596,
    "profiles": 626,
    "fitBase": true
  },
  "b_5_4": {
    "atlasSha": "c51bc0bafe245916c6d3b92e3bcd3df3c761c7267f3f8e48488a57fcb600c280",
    "sha": "78a2ce1e0b3459762ab0caa387318adab098d431af9579fc3c604d0cfcabc0d3",
    "bytes": 406999,
    "groups": 1184,
    "profiles": 1188,
    "fitBase": true
  },
  "b_5_5": {
    "atlasSha": "9a230541ac6eb36e7749812be01137b5588e73f34da732d5bcf358d0d69e48d3",
    "sha": "fb4bd23b6f9920338d0742eeb597269848a4e4d996a3ce9beecba58ab0160396",
    "bytes": 392108,
    "groups": 1184,
    "profiles": 1201,
    "fitBase": true
  },
  "b_6_2": {
    "atlasSha": "86909ed2270c282fedaecfb69d729c66e1e875a79e0a298688941bd43e570e58",
    "sha": "595ec4c972031555a9e49b81067bb6dfc9d99fd731d9106374cb404d8badb74c",
    "bytes": 684906,
    "groups": 1723,
    "profiles": 1781,
    "fitBase": true
  },
  "b_6_3": {
    "atlasSha": "a29b33ce0a86bd77a090b80d21e077f9f8f866f28498c9876dcee12d96855351",
    "sha": "9995a55ffa436af967c9fe9b20a04776675dfb2bd475d1ffae6d798c155583ab",
    "bytes": 444014,
    "groups": 1115,
    "profiles": 1253,
    "fitBase": true
  },
  "b_6_4": {
    "atlasSha": "6d1116a2ca022bb6c0d13c9f62d6d38fb161781419f004e9da9448cdf3674d1b",
    "sha": "9b821b761cfb8fb4596170b8ae49b04c00c712763ccfdcbd3a032ef1f269a93d",
    "bytes": 241841,
    "groups": 685,
    "profiles": 706,
    "fitBase": true
  },
  "b_6_5": {
    "atlasSha": "a6921c0413776ff551b22da3dc46cdfaf6ab53a0daa596f40c8aa5a8a5baa667",
    "sha": "25a5b678ca887c21a34b73ab92fff23f8a4ef53dccb18f4ee52a29b56732855c",
    "bytes": 743333,
    "groups": 2162,
    "profiles": 2302,
    "fitBase": true
  },
  "b_7_1": {
    "atlasSha": "26f1968c32156f3d62647860eeb211a13c704da620bd90a713055de86b4c7a9c",
    "sha": "f2633df3d07a90dab1996a65af4739cbcc324c2a172abb1a07c23a545ac5ce10",
    "bytes": 67503,
    "groups": 143,
    "profiles": 176,
    "fitBase": true
  },
  "b_7_2": {
    "atlasSha": "9f99e4c7b02b842f4b64197335c0dfe6a9cba56fa8ab75f126fc3ca8f135d2c1",
    "sha": "989e1d6207aa9777f9a15d54aa44a5d8e710646488c5731563610d7aa66082b9",
    "bytes": 495621,
    "groups": 1385,
    "profiles": 1505,
    "fitBase": true
  },
  "b_7_3": {
    "atlasSha": "1b7e5a27e3bc77648646192d0ca05c20167847089343232021153082bf180359",
    "sha": "734692fcdd11d822c1c00ec7ff45fec0aa42aafcfbdf9b78decf166feae01e9b",
    "bytes": 280536,
    "groups": 755,
    "profiles": 800,
    "fitBase": true
  },
  "b_7_4": {
    "atlasSha": "d242d8518ecaf560c5dd2c6734a9d1b1e75d907f23a4307c06862a4d2f6038c6",
    "sha": "4e9e5262992dd1294dbd3414200be0dd91fdb4a5d82be323f59a4274755a64e7",
    "bytes": 570324,
    "groups": 1592,
    "profiles": 1773,
    "fitBase": true
  },
  "b_7_5": {
    "atlasSha": "4cafdfae84640fb3cd5c965465702a4779f1da41992d6a1a1d4f21cdd454e80a",
    "sha": "9b9b4e28c06d7a3c5c4ab6ff3818bd4c44d35662b811b573762c592e82ae244d",
    "bytes": 663101,
    "groups": 1958,
    "profiles": 2010,
    "fitBase": true
  },
  "b_7_6": {
    "atlasSha": "7f9cd7bceedaafbb1056f9896a59a2d741ebf1f3ad514643806504bf3995ec64",
    "sha": "2e9ee5458de5483a0878ca235568ae0b4db63388e28a8f9d6a7d84d44e9c2feb",
    "bytes": 84943,
    "groups": 223,
    "profiles": 253,
    "fitBase": true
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
