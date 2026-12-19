/* SlingRig: tegelaste kihtanimatsioon (vanilla JS, canvas 2D). Mootor kutsub ball() sees SlingRig.draw(...).
 * Kihid on lõigatud tegelase enda kaadritest (art/foes/anim/cut-rig.py): põhi, silmapiirkond, iiris, laug, kulmud, suu, juuksed.
 * Aeg käib mootori sammudes (60 Hz), seega aegluup ja paus mõjuvad ka siin. Füüsikat ega tulemust rig ei mõjuta.
 * Uus tegelane: andmeplokk RIGS alla ja sama nimega osad; ilmed ja ajastus on tabelis EXPR.
 */
(function (root) {
  'use strict';
  if (!root.document) return;
  var BASE = ((document.currentScript && document.currentScript.src) || '').replace(/js\/sling-rig\.js.*$/, '');
  var RIGS = {
    'target:foe-1': /*<foe-1>*/{"open":{"idle":[[[127,260],[125,262],[119,265],[113,267],[99,267],[95,266],[91,264],[87,261],[86,259],[86,258],[87,257],[93,255],[111,254],[119,255],[124,257],[127,259]],[[234,264],[231,266],[227,268],[224,269],[220,270],[206,270],[201,269],[198,268],[190,264],[189,263],[188,261],[189,260],[195,257],[198,256],[200,256],[218,258],[224,259],[230,261],[232,262]]],"wide":[[[128,257],[125,260],[108,267],[99,267],[97,266],[91,261],[86,256],[86,254],[87,253],[90,251],[95,249],[116,249],[119,250],[124,253]],[[233,260],[232,262],[230,264],[226,266],[223,267],[219,268],[208,268],[203,267],[199,266],[196,265],[192,263],[188,260],[188,257],[194,253],[198,251],[201,250],[221,252],[231,257],[232,258]]],"smug":[[[128,262],[119,266],[113,268],[108,269],[100,269],[92,266],[89,264],[86,261],[88,259],[92,257],[102,255],[104,255],[118,256],[121,257],[128,261]],[[234,265],[232,267],[223,270],[218,271],[211,271],[204,270],[200,269],[197,268],[187,264],[187,263],[190,260],[193,259],[201,257],[226,260],[231,262]]],"hit":[null,null],"hurt":[[[123,258],[122,261],[119,264],[112,266],[108,267],[105,267],[97,266],[94,265],[90,263],[88,261],[88,258],[89,257],[94,255],[108,254],[116,255],[122,257]],null],"ko":[[[129,258],[124,263],[115,268],[110,270],[101,270],[96,269],[92,267],[87,262],[86,260],[86,258],[88,254],[90,252],[96,248],[99,247],[115,246],[119,246],[121,247],[129,253]],null],"scared":[[[130,259],[129,261],[122,268],[118,270],[114,271],[99,271],[93,270],[91,269],[85,264],[84,262],[83,257],[83,253],[84,248],[85,245],[86,243],[88,240],[92,236],[120,236],[123,238],[124,239],[129,249],[130,253]],[[237,261],[236,263],[232,269],[230,270],[210,271],[195,271],[191,269],[188,267],[187,266],[185,261],[184,258],[184,253],[185,250],[187,245],[188,243],[190,240],[196,234],[223,234],[226,235],[230,239],[233,244],[236,251],[237,258]]],"fear":[[[128,256],[123,262],[117,266],[115,267],[111,268],[101,268],[97,267],[94,266],[92,265],[88,262],[86,260],[86,252],[87,250],[90,245],[93,242],[98,239],[103,238],[112,238],[116,239],[118,240],[121,243],[124,247],[128,255]],[[236,261],[234,264],[231,267],[225,270],[221,271],[204,271],[200,270],[194,267],[189,262],[188,260],[188,254],[189,251],[196,244],[198,243],[201,242],[205,241],[211,240],[223,243],[227,245],[233,251],[235,255],[236,258]]],"angry":[[[126,260],[120,263],[114,265],[107,266],[103,266],[98,265],[95,264],[93,263],[90,261],[86,257],[86,255],[87,254],[89,253],[94,252],[95,252],[109,253],[115,254],[118,255],[123,257]],[[235,261],[234,262],[230,264],[222,267],[203,267],[199,266],[190,263],[189,261],[192,258],[194,257],[200,255],[214,254],[222,254],[232,257],[235,259]]],"rage":[[[125,260],[118,260],[91,259],[88,255],[88,251],[89,249],[93,245],[96,244],[105,244],[114,247],[116,248],[121,252],[125,256]],[[234,257],[229,259],[198,261],[191,261],[188,260],[188,259],[195,252],[203,247],[207,246],[213,245],[221,245],[228,248],[232,252],[234,255]]]},"brow":{"idle":[[103.8,221.8,0.088],[207.7,221.4,-0.036]],"wide":[[103.2,209.8,-0.186],[211.2,211.6,0.178]],"smug":[[103.2,216.9,-0.108],[212.3,202.3,0.028]],"hit":[[105.6,231.0,0.441],[203.4,231.1,-0.362]],"hurt":[[105.3,214.1,-0.23],[209.6,219.4,0.273]],"ko":[[105.2,206.8,-0.365],[208.7,221.8,0.34]],"scared":[[106.4,206.1,-0.377],[210.5,206.9,0.332]],"fear":[[104.5,210.4,-0.363],[210.2,212.0,0.3]],"angry":[[105.9,230.8,0.468],[206.0,232.6,-0.337]],"rage":[[106.7,226.7,0.557],[205.3,228.5,-0.385]]},"iris":{"iris":[211.5,257.5,10],"dot":[204.5,256,5]},"sheet":"foe-1-rig.webp","w":400,"h":500,"s":{"base":[0,0,318,408,42,57],"hair":[644,0,298,235,54,52],"eye_idle":[594,865,194,104,72,200],"eye_wide":[798,865,194,104,72,200],"eye_smug":[0,1014,194,104,72,200],"eye_hit":[408,1128,181,90,72,214],"eye_hurt":[204,1014,194,104,72,200],"dmg_hurt":[328,0,306,288,48,171],"eye_ko":[408,1014,194,104,72,200],"eye_scared":[612,1014,194,104,72,200],"eye_fear":[816,1014,194,104,72,200],"eye_angry":[0,1128,194,104,72,200],"eye_rage":[204,1128,194,104,72,200],"brow_idle_0":[448,1294,57,21,75,212],"brow_idle_1":[297,1294,74,24,172,210],"brow_wide_0":[232,1294,55,26,76,200],"brow_wide_1":[0,1294,72,33,176,199],"brow_smug_0":[381,1294,57,24,75,207],"brow_smug_1":[82,1294,73,31,176,190],"brow_hit_0":[443,1242,64,37,74,214],"brow_hit_1":[517,1242,78,37,166,214],"brow_hurt_0":[165,1294,57,29,76,201],"brow_hurt_1":[361,1242,72,38,175,202],"brow_ko_0":[605,1242,59,37,76,190],"brow_ko_1":[833,1128,74,43,173,201],"brow_scared_0":[674,1242,56,37,78,188],"brow_scared_1":[917,1128,71,43,178,187],"brow_fear_0":[740,1242,58,37,76,193],"brow_fear_1":[189,1242,71,40,177,194],"brow_angry_0":[808,1242,61,37,75,213],"brow_angry_1":[879,1242,80,37,168,215],"brow_rage_0":[52,1242,61,41,75,207],"brow_rage_1":[270,1242,81,40,167,209],"mouth_idle":[0,418,188,139,76,309],"mouth_smile":[198,418,188,139,76,309],"mouth_smug":[396,418,188,139,76,309],"mouth_laugh":[594,418,164,139,100,309],"mouth_hit":[768,418,188,139,76,309],"mouth_hurt":[0,567,188,139,76,309],"mouth_ko":[198,567,188,139,76,309],"mouth_fear":[396,567,188,139,76,309],"mouth_scared":[594,567,188,139,76,309],"mouth_angry":[792,567,188,139,76,309],"mouth_clench":[0,716,188,139,76,309],"mouth_shout":[198,716,188,139,76,309],"mouth_M":[396,716,188,139,76,309],"mouth_S":[594,716,188,139,76,309],"mouth_A":[792,716,188,139,76,309],"mouth_O":[0,865,188,139,76,309],"mouth_E":[198,865,188,139,76,309],"mouth_U":[396,865,188,139,76,309],"lid_0":[693,1128,74,58,70,224],"lid_1":[599,1128,84,66,172,222],"iris":[515,1294,20,20,202,248],"dot":[545,1294,10,11,200,251],"star":[0,1242,42,42,0,0],"drop":[123,1242,56,41,0,0],"puff":[777,1128,46,45,0,0]},"head":[42,50,359,464],"body":309.0}/*</foe-1>*/,
    'target:foe-4': /*<foe-4>*/{"open":{"idle":[[[129,236],[127,238],[124,240],[121,241],[117,242],[107,242],[104,241],[102,240],[99,237],[99,236],[100,235],[107,231],[114,230],[120,231],[126,233],[129,235]],[[224,239],[222,241],[218,243],[202,243],[199,242],[195,240],[192,237],[192,236],[193,235],[200,233],[208,232],[215,233],[224,238]]],"wide":[[[129,236],[128,237],[125,239],[121,241],[116,242],[107,242],[104,241],[99,238],[98,237],[98,236],[106,232],[113,231],[120,232],[128,234],[129,235]],[[224,239],[222,241],[219,243],[215,244],[206,244],[201,243],[197,241],[193,238],[193,235],[195,234],[201,232],[208,231],[215,232],[223,237],[224,238]]],"smug":[[[127,237],[125,239],[120,241],[114,242],[109,242],[104,241],[100,239],[99,238],[99,237],[106,234],[113,233],[119,234],[127,236]],[[222,241],[219,243],[214,244],[206,244],[202,243],[196,240],[193,238],[193,237],[200,235],[207,234],[214,235],[222,240]]],"hit":[null,null],"hurt":[[[129,236],[124,238],[121,239],[112,240],[104,240],[99,239],[97,238],[97,237],[99,235],[105,230],[113,229],[120,230],[126,232],[129,235]],null],"ko":[null,null],"scared":[[[129,238],[122,242],[117,244],[113,245],[103,245],[101,244],[98,242],[94,238],[93,236],[92,233],[92,232],[94,226],[96,223],[100,219],[102,218],[120,218],[123,220],[126,224],[127,226],[129,234]],[[228,238],[226,242],[224,244],[221,246],[215,248],[205,248],[201,247],[198,246],[194,244],[191,242],[189,240],[187,237],[187,235],[192,225],[198,219],[217,219],[219,220],[222,222],[224,224],[226,227],[228,234]]],"fear":[[[129,243],[128,244],[126,245],[121,247],[118,248],[113,249],[103,249],[97,246],[94,243],[92,239],[92,238],[94,232],[96,229],[99,226],[102,224],[104,223],[108,222],[117,222],[121,224],[123,226],[126,230],[128,234],[129,237]],[[228,238],[226,243],[222,247],[218,249],[214,250],[208,250],[201,249],[198,248],[194,246],[191,244],[190,243],[189,241],[189,240],[192,231],[194,228],[196,226],[204,222],[208,222],[218,224],[220,225],[225,230],[227,233],[228,235]]],"angry":[[[127,239],[126,240],[112,245],[111,245],[107,244],[102,242],[98,240],[97,239],[97,238],[101,234],[105,232],[112,231],[118,232],[125,236],[127,238]],[[224,240],[222,242],[220,243],[214,245],[203,245],[199,244],[197,243],[192,240],[192,238],[194,236],[200,232],[208,231],[215,232],[220,235],[224,238]]],"rage":[[[127,240],[126,242],[120,245],[111,246],[108,246],[104,245],[100,243],[96,240],[96,238],[104,230],[111,229],[118,230],[124,235],[127,238]],[[225,240],[224,241],[221,243],[219,244],[216,245],[211,246],[204,246],[199,245],[192,242],[192,241],[193,237],[195,235],[201,230],[208,229],[215,230],[223,234],[224,236],[225,239]]]},"brow":{"idle":[[113.0,208.8,0.289],[200.4,210.5,-0.298]],"wide":[[109.7,201.6,0.23],[204.3,202.5,-0.196]],"smug":[[113.0,208.8,0.289],[214.7,188.5,-0.063]],"hit":[[116.6,217.6,0.49],[201.4,215.9,-0.408]],"hurt":[[111.4,196.5,-0.22],[208.7,196.2,0.185]],"ko":[[109.5,206.7,-0.403],[209.1,205.7,0.313]],"scared":[[108.3,188.4,-0.3],[209.6,188.8,0.253]],"fear":[[105.7,195.4,-0.301],[209.0,193.9,0.199]],"angry":[[110.9,214.1,0.488],[205.5,214.2,-0.457]],"rage":[[108.7,213.7,0.45],[205.5,214.1,-0.473]]},"iris":{"iris":[206,233.5,9.3],"dot":[207,237.5,8]},"sheet":"foe-4-rig.webp","w":400,"h":500,"s":{"base":[0,0,315,402,43,63],"hair":[588,0,284,197,59,60],"glass":[428,1125,288,64,48,211],"eye_idle":[0,871,204,117,66,170],"eye_wide":[214,871,204,117,66,170],"eye_smug":[428,871,204,117,66,170],"eye_hit":[214,1125,204,87,66,186],"eye_hurt":[642,871,204,117,66,170],"dmg_hurt":[325,0,253,318,47,144],"eye_ko":[0,998,204,117,66,170],"eye_scared":[214,998,204,117,66,170],"eye_fear":[428,998,204,117,66,170],"eye_angry":[642,998,204,117,66,170],"eye_rage":[0,1125,204,117,66,170],"brow_idle_0":[198,1303,44,20,91,198],"brow_idle_1":[829,1252,54,27,176,198],"brow_wide_0":[403,1303,46,18,88,192],"brow_wide_1":[335,1303,58,19,177,193],"brow_smug_0":[252,1303,44,20,91,198],"brow_smug_1":[0,1303,63,24,183,178],"brow_hit_0":[694,1252,51,29,90,201],"brow_hit_1":[755,1252,64,29,170,201],"brow_hurt_0":[140,1303,48,22,87,185],"brow_hurt_1":[73,1303,57,23,181,183],"brow_ko_0":[434,1252,50,31,86,190],"brow_ko_1":[626,1252,58,30,180,190],"brow_scared_0":[494,1252,56,31,80,174],"brow_scared_1":[291,1252,66,33,179,173],"brow_fear_0":[560,1252,56,31,77,182],"brow_fear_1":[893,1252,65,27,179,181],"brow_angry_0":[367,1252,57,33,84,197],"brow_angry_1":[141,1252,64,35,171,195],"brow_rage_0":[215,1252,66,34,76,196],"brow_rage_1":[66,1252,65,36,172,194],"mouth_idle":[0,412,178,143,78,303],"mouth_smug":[188,412,178,143,78,303],"mouth_laugh":[376,412,178,143,78,303],"mouth_hit":[564,412,178,143,78,303],"mouth_hurt":[752,412,178,143,78,303],"mouth_ko":[0,565,178,143,78,303],"mouth_fear":[188,565,178,143,78,303],"mouth_scared":[376,565,178,143,78,303],"mouth_angry":[564,565,178,143,78,303],"mouth_clench":[752,565,178,143,78,303],"mouth_shout":[0,718,178,143,78,303],"mouth_M":[188,718,178,143,78,303],"mouth_A":[376,718,178,143,78,303],"mouth_O":[564,718,178,143,78,303],"mouth_U":[752,718,178,143,78,303],"lid_0":[726,1125,68,52,82,212],"lid_1":[804,1125,74,51,176,213],"iris":[306,1303,19,20,197,224],"dot":[459,1303,17,16,199,230],"star":[944,1125,42,42,0,0],"drop":[0,1252,56,41,0,0],"puff":[888,1125,46,45,0,0],"mouth_S":[188,412,178,143,78,303],"mouth_E":[376,412,178,143,78,303],"mouth_smile":[0,412,178,143,78,303]},"head":[44,60,356,464],"body":307.0,"lid":[243,245],"soft":0.45,"dotFor":["scared","fear"]}/*</foe-4>*/,
    'target:foe-5': /*<foe-5>*/{"open":{"idle":[[[120,266],[100,266],[95,265],[95,263],[97,261],[101,259],[107,258],[113,259],[119,263],[120,264]],[[218,268],[217,269],[204,270],[196,270],[186,269],[186,267],[194,262],[202,261],[209,262],[218,267]]],"wide":[[[123,267],[110,268],[109,268],[94,267],[91,266],[89,264],[89,261],[98,254],[106,253],[113,254],[123,264]],[[221,268],[219,269],[184,269],[182,268],[182,266],[183,264],[185,262],[192,256],[201,255],[210,256],[221,267]]],"smug":[[[121,265],[99,265],[91,264],[91,262],[99,257],[106,256],[112,257],[120,263],[121,264]],[[220,268],[211,269],[203,269],[185,268],[185,267],[194,262],[202,261],[210,262],[220,267]]],"hit":[null,null],"hurt":[[[126,265],[125,266],[101,266],[93,265],[89,263],[89,261],[99,253],[107,252],[115,253],[119,255],[125,261],[126,263]],null],"ko":[[[124,266],[102,267],[99,267],[94,266],[92,265],[92,264],[94,263],[100,261],[108,260],[115,261],[121,263],[123,264],[124,265]],null],"scared":[[[124,262],[121,265],[112,268],[102,268],[97,267],[91,264],[89,262],[88,260],[88,254],[90,250],[95,245],[99,243],[109,243],[113,244],[116,246],[118,248],[121,252],[124,258]],[[222,262],[219,265],[216,267],[214,268],[210,269],[189,269],[186,268],[184,267],[181,264],[180,262],[180,259],[182,254],[183,252],[189,246],[192,244],[195,243],[200,243],[208,244],[212,245],[217,249],[222,254]]],"fear":[[[125,258],[124,260],[123,261],[120,262],[100,262],[94,260],[90,258],[89,257],[88,255],[88,252],[90,248],[92,245],[95,242],[98,240],[114,240],[116,241],[122,247],[124,250],[125,253]],[[225,259],[222,262],[218,264],[215,265],[209,266],[199,266],[191,265],[186,264],[184,263],[182,261],[182,258],[183,254],[186,249],[192,243],[194,242],[197,241],[209,241],[212,242],[214,243],[218,246],[223,252],[224,254],[225,257]]],"angry":[[[119,267],[115,267],[94,266],[91,265],[90,264],[90,263],[97,259],[104,258],[111,259],[119,266]],[[219,268],[215,269],[184,269],[184,268],[193,261],[201,260],[209,261],[219,267]]],"rage":[[[119,267],[115,267],[94,265],[91,264],[91,262],[98,258],[105,257],[111,258],[117,263],[119,265]],[[220,266],[219,267],[216,268],[194,269],[189,269],[186,268],[186,267],[187,266],[195,260],[203,259],[210,260],[220,265]]]},"brow":{"idle":[[108.6,237.1,-0.058],[194.8,239.7,0.001]],"wide":[[110.0,236.0,-0.046],[194.6,239.2,0.026]],"smug":[[108.6,237.1,-0.058],[205.3,218.9,0.046]],"hit":[[107.0,246.4,0.302],[191.9,248.0,-0.203]],"hurt":[[107.4,222.9,-0.337],[199.1,221.8,0.227]],"ko":[[107.3,229.5,-0.327],[197.9,231.8,0.239]],"scared":[[104.8,210.9,-0.221],[204.9,209.5,0.105]],"fear":[[107.2,215.6,-0.242],[197.7,216.9,0.258]],"angry":[[107.9,246.0,0.312],[193.2,247.8,-0.231]],"rage":[[106.5,244.8,0.318],[190.6,247.7,-0.284]]},"iris":{"iris":[110,262.6,8.3]},"sheet":"foe-5-rig.webp","w":400,"h":500,"s":{"base":[0,0,315,369,43,96],"hair":[588,0,300,182,48,93],"eye_idle":[0,850,202,103,62,200],"eye_wide":[212,850,202,103,62,200],"eye_smug":[424,850,202,103,62,200],"eye_hit":[212,1076,202,68,62,219],"eye_hurt":[636,850,202,103,62,200],"dmg_hurt":[325,0,253,263,47,198],"eye_ko":[0,963,202,103,62,200],"eye_scared":[212,963,202,103,62,200],"eye_fear":[424,963,202,103,62,200],"eye_angry":[636,963,202,103,62,200],"eye_rage":[0,1076,202,103,62,200],"brow_idle_0":[789,1189,49,17,82,228],"brow_idle_1":[71,1227,50,13,170,234],"brow_wide_0":[848,1189,49,17,83,227],"brow_wide_1":[131,1227,55,13,167,233],"brow_smug_0":[907,1189,49,17,82,228],"brow_smug_1":[548,1189,67,22,173,210],"brow_hit_0":[405,1189,56,23,76,236],"brow_hit_1":[625,1189,64,22,163,237],"brow_hurt_0":[764,1076,57,33,76,205],"brow_hurt_1":[898,1076,65,31,171,205],"brow_ko_0":[831,1076,57,32,76,213],"brow_ko_1":[0,1189,64,28,170,217],"brow_scared_0":[699,1189,53,21,79,203],"brow_scared_1":[0,1227,61,17,174,203],"brow_fear_0":[276,1189,51,24,81,203],"brow_fear_1":[74,1189,61,27,170,203],"brow_angry_0":[212,1189,54,25,78,234],"brow_angry_1":[471,1189,67,23,162,236],"brow_rage_0":[145,1189,57,26,75,232],"brow_rage_1":[337,1189,58,24,162,235],"mouth_idle":[0,379,192,147,64,300],"mouth_smug":[202,379,192,147,64,300],"mouth_laugh":[404,379,192,147,64,300],"mouth_hit":[606,379,138,147,82,300],"mouth_hurt":[754,379,192,147,64,300],"mouth_ko":[0,536,192,147,64,300],"mouth_fear":[202,536,192,147,64,300],"mouth_scared":[404,536,192,147,64,300],"mouth_angry":[606,536,192,147,64,300],"mouth_clench":[808,536,192,147,64,300],"mouth_shout":[0,693,192,147,64,300],"mouth_M":[202,693,192,147,64,300],"mouth_A":[404,693,192,147,64,300],"mouth_O":[606,693,192,147,64,300],"mouth_U":[808,693,192,147,64,300],"lid_0":[516,1076,64,50,78,234],"lid_1":[424,1076,82,52,168,234],"iris":[762,1189,17,18,102,254],"star":[646,1076,42,42,0,0],"drop":[698,1076,56,41,0,0],"puff":[590,1076,46,45,0,0],"mouth_S":[202,379,192,147,64,300],"mouth_E":[404,379,192,147,64,300],"mouth_smile":[0,379,192,147,64,300]},"head":[44,93,357,463],"body":306.0,"lid":[270,272],"soft":0.3,"dotFor":[]}/*</foe-5>*/
  };
  // olek -> ilme. seq: [kestus sammudes, { eye, brow, mouth }] (kordub, kui pole once); by/ba: kulmude lisanihe ja -pööre
  var EXPR = {
    idle: { eye: 'idle', brow: 'idle', mouth: 'idle', seq: [[150, {}], [70, { mouth: 'smile' }], [60, { eye: 'wide', brow: 'wide' }], [130, {}], [80, { brow: 'smug', mouth: 'smile' }]] },
    smug: { eye: 'smug', brow: 'smug', mouth: 'smug', once: 1, seq: [[26, {}], [44, { eye: 'smug', mouth: 'laugh', laugh: 1 }], [999, {}]] },
    scared: { eye: 'scared', brow: 'scared', mouth: 'scared', iris: 'dot', seq: [[34, {}], [16, { mouth: 'fear' }]] },
    hit: { eye: 'hit', brow: 'hit', mouth: 'shout', once: 1, seq: [[9, {}], [99, { mouth: 'hit' }]] },
    hurt: { eye: 'hurt', brow: 'hurt', mouth: 'hurt', seq: [[90, {}], [46, { mouth: 'ko' }], [80, {}], [36, { mouth: 'hit' }]] },
    angry: { eye: 'angry', brow: 'angry', mouth: 'angry', seq: [[80, {}], [50, { eye: 'rage', brow: 'rage', mouth: 'clench' }], [34, { eye: 'rage', brow: 'rage', mouth: 'shout' }], [40, { mouth: 'clench' }]] },
    ko: { eye: 'ko', brow: 'ko', mouth: 'ko' }
  };
  var reduced = root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mem = {}, all = [], A = document.createElement('canvas'), B = document.createElement('canvas'), a = A.getContext('2d'), b = B.getContext('2d'),
    C = document.createElement('canvas'), c2 = C.getContext('2d');
  var clamp = function (v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }, mix = function (p, q, t) { return p + (q - p) * t; };
  var ease = function (t) { return t * t * (3 - 2 * t); };

  // leht ja selle poolitused (väike tegelane ekraanil jääb terav, ei virvenda)
  Object.keys(RIGS).forEach(function (k) {
    var R = RIGS[k]; if (!R.sheet) return;
    var im = new Image();
    im.onload = function () {
      var lv = [im], w = im.width, h = im.height, src = im;
      for (var i = 0; i < 3; i++) {
        var c = document.createElement('canvas'); w = Math.ceil(w / 2); h = Math.ceil(h / 2); c.width = w; c.height = h;
        var x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, im.width / Math.pow(2, i + 1), im.height / Math.pow(2, i + 1)); lv.push(c);
        // järgmine tase tehakse eelmisest; täpne mõõt on alati algse jagatis
        src = im;
      }
      R.lv = lv;
    };
    im.src = BASE + 'img/' + R.sheet;
  });

  function spring(o, k, target, stiff, damp) { var v = k + 'v'; o[v] = (o[v] || 0) + (target - o[k]) * stiff - (o[v] || 0) * damp; o[k] += o[v]; }
  // kõne: tähest suukuju; täht kestab ~4 sammu, pikk tekst räägitakse kiiremini, et mahuks mulli aega
  var VIS = { a: 'A', 'ä': 'A', o: 'O', 'õ': 'O', 'ö': 'O', u: 'U', 'ü': 'U', e: 'E', i: 'E', m: 'M', b: 'M', p: 'M', v: 'M', f: 'M' };
  function viseme(txt, t) {
    var i = Math.floor((t - 6) / Math.min(4.5, 100 / txt.length)); if (t < 6 || i >= txt.length) return null;
    var c = txt.charAt(i).toLowerCase(); return VIS[c] || (/[a-zšž]/.test(c) ? 'S' : 'M');
  }
  function newMem(id, key, x, y, step) {
    return { id: id, key: key, x: x, y: y, vx: 0, vy: 0, step: step - 1, seen: step, drawn: -9, out: null, dx: 0, gl: 0, gy2: 0, gr: 0, seed: Math.random() * 1000, state: null, t: 0,
      eye: { idle: 1 }, brow: { idle: 1 }, mouth: { idle: 1 }, dmg: 0, dot: 0, gx: 0, gy: 0, lid: 0, blink: 60 + Math.random() * 120, bt: -1, sac: 0, sx: 0, sy: 0,
      hx: 0, hy: 0, jx: 0, jy: 0, lean: 0, mo: 0, st: 0, sink: 0.15, still: 9, red: 0, bob: 0, stars: 0, sweat: 0, fx: [] };
  }
  function fade(o, to, rate) {   // kaalud liiguvad sihi poole, summa on alati 1
    if (o[to] == null) o[to] = 0;
    var s = 0, k; o[to] = Math.min(1, o[to] + rate);
    for (k in o) if (k !== to) s += o[k];
    var left = 1 - o[to]; for (k in o) if (k !== to) { o[k] = s ? o[k] * left / s : 0; if (o[k] < 0.004) delete o[k]; }
    if (Object.keys(o).length === 1) o[to] = 1;
  }
  function pose(m, st) {
    var E = EXPR[st.state] || EXPR.idle, e = { eye: E.eye, brow: E.brow, mouth: E.mouth, iris: E.iris };
    if (E.seq && !(reduced && !E.once)) {
      var tot = 0, i, t; E.seq.forEach(function (q) { tot += q[0]; });
      t = E.once ? m.t : (m.t + (st.state === 'idle' ? m.seed : 0)) % tot;
      for (i = 0; i < E.seq.length; i++) { if (t < E.seq[i][0] || i === E.seq.length - 1) { for (var k in E.seq[i][1]) e[k] = E.seq[i][1][k]; break; } t -= E.seq[i][0]; }
    }
    return e;
  }
  function update(m, R, st, x, y, r, ang, n) {
    if (st.state !== m.state) {
      if (m.state !== null) { m.mov = (m.mov || 0) + (st.state === 'hit' ? 0.12 : 0.05); if (st.state === 'scared') { m.hyv = (m.hyv || 0) - 0.05; m.stv = (m.stv || 0) + 0.02; } }
      if (st.state === 'hit') { m.jyv = (m.jyv || 0) + 0.07; m.hxv = (m.hxv || 0) + (Math.random() - 0.5) * 0.1; }
      m.state = st.state; m.t = 0;
    }
    var vx = (x - m.x) / n / r, vy = (y - m.y) / n / r;
    if (Math.abs(x - m.x) > r * 2.5 || Math.abs(y - m.y) > r * 2.5) { vx = m.vx; vy = m.vy; }   // uus tase või hüpe, ei raputa
    m.x = x; m.y = y; vx = mix(m.vx, vx, 0.6); vy = mix(m.vy, vy, 0.6);
    var wx = clamp(vx - m.vx, -0.25, 0.25), wy = clamp(vy - m.vy, -0.25, 0.25), c = Math.cos(ang), s = Math.sin(ang), ax = wx * c + wy * s, ay = -wx * s + wy * c;
    m.vx = vx; m.vy = vy;
    // raskus: maandumisel vajub hooga sügavale, siis jääb laia põhjaga istuma; õhus on ümar
    if (Math.abs(vy) < 0.012) m.still += n; else m.still = 0;
    if (wy < -0.035) { m.still = 9; m.sinkv = (m.sinkv || 0) + Math.min(0.09, -wy * 0.45); }
    var rest = m.still > 3;
    if (reduced) ax = ay = 0;
    var e = pose(m, st), say = st.say && st.state !== 'scared' && R.s.mouth_A ? viseme(st.say, st.sayT) : null; if (say) e.mouth = say;
    var calm = st.state === 'idle' || st.state === 'smug';
    while (n-- > 0) {
      m.t++;
      fade(m.eye, e.eye, st.state === 'hit' || st.state === 'scared' ? 0.22 : 0.11); fade(m.mouth, e.mouth, say ? 0.34 : st.state === 'hit' ? 0.4 : 0.24);
      for (var bn in m.brow) if (!R.brow[bn]) delete m.brow[bn];
      fade(m.brow, e.brow, calm ? 0.07 : 0.16);
      if (e.mouth !== m.lm) { m.mov = (m.mov || 0) + (say ? 0.012 : 0.035); m.lm = e.mouth; }
      m.dmg = clamp(m.dmg + (st.state === 'hurt' || st.state === 'ko' || st.hp < 0.6 ? 0.09 : -0.09), 0, 1);
      m.red = mix(m.red, st.state === 'angry' ? 1 : 0, 0.04); m.stars = mix(m.stars, st.state === 'hurt' || st.state === 'ko' ? 1 : 0, 0.08); m.sweat = mix(m.sweat, st.state === 'scared' ? 1 : 0, 0.12);
      // pilk: jälgib kuuli, ootel heidab vahel pilgu kõrvale; silm hüppab, siis püsib
      if (--m.sac <= 0) { m.sac = 50 + Math.random() * 110; var far = calm && Math.random() < 0.45; m.sx = far ? (Math.random() - 0.5) * 1.5 : 0; m.sy = far ? (Math.random() - 0.5) * 0.7 : 0; if (far) m.sac = 26 + Math.random() * 30; }
      var lx = st.look ? st.look.x : 0, ly = st.look ? st.look.y : 0;
      spring(m, 'gx', clamp(lx + (calm ? m.sx : 0), -1, 1), 0.2, 0.62); spring(m, 'gy', clamp(ly + (calm ? m.sy : 0), -1, 1), 0.2, 0.62);
      // pilgutus: kiire alla (4), hetk kinni (2), aeglasem üles (8); mõnikord topelt
      if (m.bt < 0 && --m.blink <= 0 && st.state !== 'hit' && st.state !== 'ko') m.bt = 0;
      if (m.bt >= 0) {
        m.bt++; m.lid = m.bt < 5 ? ease(m.bt / 4) : m.bt < 7 ? 1 : 1 - ease(clamp((m.bt - 6) / 8, 0, 1));
        if (m.bt > 14) { m.bt = -1; m.lid = 0; m.blink = Math.random() < 0.18 ? 5 : (st.state === 'scared' ? 50 : st.state === 'hurt' ? 45 : 110) + Math.random() * 150; }
      }
      // vedrud: juuksed (pehme), põsed ja lõug (raske), kalle, suu, venitus liikumise järgi
      spring(m, 'hx', clamp(-ax * 2.2 - m.vx * 0.25, -0.2, 0.2), 0.10, 0.13); spring(m, 'hy', clamp(-ay * 1.8 - m.vy * 0.5, -0.16, 0.16), 0.13, 0.15);
      spring(m, 'jx', clamp(-ax * 1.5, -0.12, 0.12), 0.13, 0.12); spring(m, 'jy', clamp(-ay * 1.6, -0.14, 0.14), 0.16, 0.12);
      spring(m, 'sink', rest ? 0.155 + (reduced ? 0 : 0.014 * Math.sin((m.t + m.seed) * 0.06)) : 0, rest ? 0.09 : 0.16, rest ? 0.17 : 0.4); m.sink = clamp(m.sink, 0, 0.34);
      spring(m, 'gy2', clamp(-ay * 60 - m.vy * 18, -7, 6) + (st.state === 'angry' ? 1.5 : 0), 0.2, 0.2); spring(m, 'gl', clamp(-ax * 6, -0.7, 0.7), 0.2, 0.22); spring(m, 'gr', m.dmg * 0.075 + clamp(ax * 0.5, -0.08, 0.08), 0.14, 0.16);
      m.gy2 = clamp(m.gy2, -8, 8); m.gr = clamp(m.gr, -0.14, 0.16);
      spring(m, 'mo', 0, 0.22, 0.3); spring(m, 'st', clamp(Math.abs(m.vy) * 0.35, 0, 0.1), 0.14, 0.22);
      m.hx = clamp(m.hx, -0.26, 0.26); m.hy = clamp(m.hy, -0.16, 0.18); m.jx = clamp(m.jx, -0.13, 0.13); m.jy = clamp(m.jy, -0.14, 0.16); m.mo = clamp(m.mo, -0.14, 0.2);
      if (e.laugh) { m.jy += 0.012 * Math.sin(m.t * 0.75); m.hy += 0.008 * Math.sin(m.t * 0.75 + 1); }
      ax = ay = 0;   // tõuge mõjub ühe korra
      // piisad ja aur
      if (!reduced) {
        // pisarad: lehvik pea kontuurilt välja, vasak ja parem vaheldumisi, edasi lendavad raskuse all kaarega
        if (st.state === 'scared' && m.t % 5 === 1) { var dn = (m.t - 1) / 5, da = [0.36, 0.62, 0.88, 1.12, 0][(dn >> 1) % 5]; if (da) m.fx.push({ k: 'drop', s: dn % 2 ? 1 : -1, a: da, t: 0, T: 42 }); }   // madalam enne, kõrgem järel: ei põrku kokku
        if (st.state === 'angry' && m.t % 64 === 30) { m.fx.push({ k: 'puff', s: 1, v: 0.45, a: -0.6, t: 0, T: 40 }); m.fx.push({ k: 'puff', s: -1, v: 0.45, a: -0.6, t: 0, T: 40 }); }
      }
      for (var i = m.fx.length - 1; i >= 0; i--) if (++m.fx[i].t > m.fx[i].T) m.fx.splice(i, 1);
    }
  }

  function part(R, g, name, img, ls, al, dx, dy) {
    var q = R.s[name]; if (!q || al <= 0.004) return;
    g.globalAlpha = al; g.drawImage(img, q[0] * ls, q[1] * ls, q[2] * ls, q[3] * ls, q[4] + (dx || 0), q[5] + (dy || 0), q[2], q[3]);
  }
  function path(g, p) {   // silmaava sujuva kontuuriga
    g.beginPath(); var n = p.length, q = p[n - 1]; g.moveTo((q[0] + p[0][0]) / 2, (q[1] + p[0][1]) / 2);
    for (var i = 0; i < n; i++) { q = p[(i + 1) % n]; g.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + q[0]) / 2, (p[i][1] + q[1]) / 2); }
    g.closePath();
  }
  function stack(o, f) { var sum = 0; for (var k in o) { sum += o[k]; f(k, sum ? o[k] / sum : 0); } }   // järjest peale: tulemus on täpne segu

  function face(R, g, m, img, ls) {
    part(R, g, 'base', img, ls, 1);
    part(R, g, 'dmg_hurt', img, ls, ease(m.dmg));
    stack(m.eye, function (k, al) {
      part(R, g, 'eye_' + k, img, ls, al);
      var op = R.open[k]; if (!op) return;
      var ir = (R.dotFor || ['scared']).indexOf(k) >= 0 ? 'dot' : 'iris', I = R.iris[ir];
      for (var s = 0; s < 2; s++) {
        var p = op[s]; if (!p) continue;
        if (!p.bb) { var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; p.forEach(function (v) { x0 = Math.min(x0, v[0]); x1 = Math.max(x1, v[0]); y0 = Math.min(y0, v[1]); y1 = Math.max(y1, v[1]); }); p.bb = [x0, y0, x1, y1]; }
        var bb = p.bb, w = bb[2] - bb[0], h = bb[3] - bb[1], half = h < 22;
        // poolsuletud silmas on iirise keskpunkt lau all, nagu joonistusel
        var ix = (bb[0] + bb[2]) / 2 + m.gx * (w / 2 - I[2] * 0.95) * 0.8, iy = (half ? bb[1] + h * 0.32 : (bb[1] + bb[3]) / 2) + m.gy * (half ? h * 0.26 : (h / 2 - I[2]) * 0.75);
        if (k === 'ko') { ix = (bb[0] + bb[2]) / 2; iy = bb[1] + 3; }
        g.save(); path(g, p); g.clip(); part(R, g, ir, img, ls, al, ix - I[0], iy - I[1]);
        if (m.lid > 0 && m.lid < 1) part(R, g, 'lid_' + s, img, ls, al, 0, -(1 - m.lid) * (h + 3) + (bb[3] - (R.lid ? R.lid[s] : s ? 271 : 268)) * m.lid);
        g.restore();
        if (m.lid > 0.7) part(R, g, 'lid_' + s, img, ls, al * ease((m.lid - 0.7) / 0.3));
      }
    });
    stack(m.mouth, function (k, al) { part(R, g, 'mouth_' + k, img, ls, al); });
    // kulmud: asend liigub pidevalt, kuju haihtub samal ajal järgmiseks
    for (var s = 0; s < 2; s++) {
      var px = 0, py = 0, pa = 0, k;
      for (k in m.brow) { var P = R.brow[k][s]; px += P[0] * m.brow[k]; py += P[1] * m.brow[k]; pa += P[2] * m.brow[k]; }
      py += m.hy * 14 + m.lid * 2.5 - Math.max(0, -m.gy) * 2 + (m.state === 'scared' && !reduced ? Math.sin(m.t * 1.9 + s) * 0.9 : 0);
      stack(m.brow, function (k, al) {
        var P = R.brow[k][s]; g.save(); g.translate(px, py); g.rotate(pa - P[2]); g.translate(-P[0], -P[1]); part(R, g, 'brow_' + k + '_' + s, img, ls, al); g.restore();
      });
    }
    if (m.red > 0.02) { g.globalCompositeOperation = 'source-atop'; g.globalAlpha = m.red * (0.13 + 0.05 * Math.sin(m.t * 0.16)); g.fillStyle = '#d81808'; g.fillRect(0, 0, R.w, R.h); g.globalCompositeOperation = 'source-over'; }
    g.globalAlpha = 1;
  }

  // Koolutus: horisontaalsed ribad täispikslites, fn(v) annab nihke ja laiuse, Y(v) kõrguse. v: 0 ülal, 1 all
  // Naaberread liidetakse üheks ribaks, kuni serv nihkub alla poole piksli: pilt on sama, joonistusi on mitu korda vähem
  function warp(src, dst, w, h, fn, Y) {
    var cx = w / 2, y0 = 0, o0 = fn(0.5 / h), s0 = Y(0) * h, y, o, s1, s2, TOL = 0.45;
    for (y = 1; y <= h; y++) {
      s1 = Y(y / h) * h; o = y < h ? fn((y + 0.5) / h) : null;
      if (o && Math.abs(o[0] - o0[0]) * w + Math.abs(o[1] - o0[1]) * cx < TOL && Math.abs((s1 - y) - (s0 - y0)) < TOL) continue;
      s0 = clamp(s0, 0, h - 0.01); s2 = clamp(s1, 0.01, h);
      if (s2 > s0) { var om = fn((y0 + y) / 2 / h); dst.drawImage(src, 0, s0, w, s2 - s0, cx - cx * om[1] + om[0] * w, y0, w * om[1], y - y0); }
      y0 = y; s0 = s1; o0 = o;
    }
  }

  var DROP = Math.PI - Math.atan2(37, 50);   // joonistatud pisar on lehel kaldu: pööre, mis paneb ümara otsa paremale
  function fxDraw(R, g, m, img, ls, front, r, ang) {
    var q, i, f, u, k = 1 / R.body * 2 * r;   // lehe piksel -> maailma ühik
    g.save(); if (ang) g.rotate(ang);
    if (m.stars > 0.02) {
      q = R.s.star;
      for (i = 0; i < 4; i++) {
        var an = m.t * 0.075 + i * Math.PI / 2 + m.seed, z = Math.sin(an); if ((z > 0) !== front) continue;
        var sz = k * (0.75 + 0.25 * z); g.save(); g.globalAlpha *= m.stars; g.translate(Math.cos(an) * r * 1.16, -r * 1.12 + z * r * 0.24 + Math.cos(an + 1) * r * 0.08); g.rotate(Math.sin(an * 1.3) * 0.5); g.scale(sz, sz);
        g.drawImage(img, q[0] * ls, q[1] * ls, q[2] * ls, q[3] * ls, -q[2] / 2, -q[3] / 2, q[2], q[3]); g.restore();
      }
    }
    g.restore(); if (!front) return;
    for (i = 0; i < m.fx.length; i++) {
      f = m.fx[i]; u = f.t / f.T; q = R.s[f.k]; g.save();
      if (f.k === 'drop') {
        // kaar: algus pea kontuuril, suund kontuurist välja; pisar on alati lennusuunas, saba taga
        var v = 0.046 + 0.026 * Math.sin(f.a), G = 0.0046, ca = Math.cos(f.a), sa = Math.sin(f.a), vx = f.s * ca * v, vy = -sa * v + G * f.t;
        g.translate(r * (f.s * ca * 1.0 + vx * f.t), r * (-0.42 - sa * 1.05 - sa * v * f.t + G * f.t * f.t / 2));
        g.rotate(Math.atan2(vy, vx)); g.globalAlpha *= Math.min(1, f.t / 3, (f.T - f.t) / 9);
        var z1 = k * (0.45 + 0.4 * Math.min(1, f.t / 7)), sp = Math.min(1.25, 0.85 + Math.sqrt(vx * vx + vy * vy) * 3.5); g.scale(z1 * sp, (f.s > 0 ? -1 : 1) * z1 / sp); g.rotate(DROP);
      } else {
        var out = 1 - (1 - u) * (1 - u), z2 = k * (0.5 + out * 0.6); g.globalAlpha *= Math.sin(Math.PI * Math.min(1, u * 1.05)) * 0.9;
        g.translate(f.s * r * (0.95 + out * f.v * 0.8), r * (f.a - 0.35 * out - 0.1)); g.scale(f.s * z2, z2);
      }
      g.drawImage(img, q[0] * ls, q[1] * ls, q[2] * ls, q[3] * ls, -q[2] / 2, -q[3] / 2, q[2], q[3]); g.restore();
    }
  }

  // Istumine: pea vajub d võrra alla ja see osa, mis läheks maast läbi, surutakse tulpade kaupa laiaks põhjaks (kontuur jääb sama paks)
  function settle(d2, n, o, r, d, wide, rolled) {
    var RR = r * 1.05, RX = RR * (1 + wide), G = o + r * 1.045, pad = r * 0.07, y0 = Math.round(o - r * 0.15), e = r * 0.035, st = 1, x, u, sb, ov, lift, sh, f;
    // tulpi on vaja ainult seal, kus põhi maani ulatub
    var need = clamp((G - 4 * e - d - o) / RR, 0, 1), xa = Math.ceil(o - RX * (rolled ? 1.5 : Math.sqrt(1 - need * need))), xb = 2 * o - xa;
    d2.setTransform(1, 0, 0, 1, 0, 0); d2.clearRect(0, 0, n + 1, n + 1); d2.imageSmoothingQuality = 'medium';
    d2.drawImage(C, 0, 0, n, y0, 0, d, n, y0); d2.drawImage(C, 0, y0, xa, n - y0, 0, y0 + d, xa, n - y0);
    function at(px) { u = (px - o) / RX; sb = o + RR * Math.sqrt(Math.max(0, 1 - u * u)); ov = sb + d - G; lift = (ov + Math.sqrt(ov * ov + e * e)) / 2; }
    for (x = xa; x < xb; x += st) {
      at(x + 0.5); var l0 = lift; st = 1;
      while (x + st < xb && st < 12) { at(x + st + 0.5); if (Math.abs(lift - l0) > 0.4) break; st++; }   // sama kõrgusega tulbad korraga
      at(x + st / 2); sh = sb + pad - y0;
      d2.drawImage(C, x, y0, st, sh, x, y0 + d, st, sh - lift);
      f = rolled ? Math.max(sb + pad, G + pad - d + lift) : n;       // tagurpidi pea: maast madalamale jäävad juuksed surutakse lapikuks
      if (f > sb + pad) d2.drawImage(C, x, sb + pad, st, f - sb - pad, x, sb + pad + d - lift, st, f - sb - pad);
      if (rolled) d2.drawImage(C, x, f, st, n - f, x, f + d - lift, st, (n - f) * 0.16);
    }
    d2.drawImage(C, x, y0, n - x, n - y0, x, y0 + d, n - x, n - y0);
  }

  function find(key, st, x, y, r, step) {
    var id = st.id, m = id != null ? mem[id] : null, i;
    if (m && (m.key !== key || step < m.step - 2)) m = null;      // uus tase: samad id-d, algab puhtalt
    if (!m && id == null) {                                       // KO tont: võtab üle äsja kadunud tegelase asendi ja juuste hoo
      for (i = 0; i < all.length; i++) if (all[i].key === key && Math.abs(all[i].x - x) < r && Math.abs(all[i].y - y) < r && Math.abs(step - all[i].seen) < 60 && all[i].last !== step) { m = all[i]; break; }
      if (m && m.id != null) { delete mem[m.id]; m.id = null; }
    }
    if (!m) { m = newMem(id, key, x, y, step); if (id != null) mem[id] = m; all.push(m); }
    if (all.length > 24) all = all.filter(function (q) { if (Math.abs(step - q.seen) < 200) return true; if (mem[q.id] === q) delete mem[q.id]; return false; });
    return m;
  }

  function draw(ctx, key, st, x, y, ang, step) {
    var R = RIGS[key]; if (!R || !R.lv) return false;
    var r = st.r, m = find(key, st, x, y, r, step), n = clamp(Math.round(step - m.step), 0, 6);
    if (m.state === null || n > 0) update(m, R, st, x, y, r, ang, Math.max(1, n));
    m.step = step; m.seen = step; m.last = step;
    // mitu ekraanipikslit on üks lehe piksel: näkku joonistame täpselt vajaliku suurusega
    var T = ctx.getTransform ? ctx.getTransform() : { a: 1, b: 0 }, dev = Math.sqrt(T.a * T.a + T.b * T.b) || 1, k = 2 * r / R.body, s = clamp(k * dev, 0.08, 1.25);
    var li = s > 0.6 ? 0 : s > 0.3 ? 1 : s > 0.15 ? 2 : 3, img = R.lv[li], ls = 1 / Math.pow(2, li), w = Math.ceil(R.w * s), h = Math.ceil(R.h * s);
    // valmis pea on tegelase enda vahemälus: sama sammu (120 Hz ekraan) ei joonistata uuesti, rahulik tegelane uueneb igal teisel sammul
    var P = s / k, half = 2.15 * r, n2 = Math.ceil(half * 2 * P), o2 = n2 / 2, rr = r * P, heavy = clamp(m.sink / 0.155, 0, 1), dx = 0;
    var calm = m.still > 20 && m.bt < 0 && m.t > 24 && !st.say && Math.abs(m.hxv || 0) + Math.abs(m.sinkv || 0) < 0.004 && (st.state === 'idle' || st.state === 'smug' || st.state === 'hurt');
    var age = step - m.drawn, fresh = m.out && m.on === n2 && Math.abs(m.oa - ang) < 0.004 && age >= 0 && age < (calm ? 2 : 1);
    if (!fresh) {
    m.drawn = step; m.on = n2; m.oa = ang;
    if (A.width < w || A.height < h) { A.width = B.width = Math.max(A.width, w); A.height = B.height = Math.max(A.height, h); }
    a.setTransform(1, 0, 0, 1, 0, 0); a.clearRect(0, 0, w + 1, h + 1); b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, w + 1, h + 1);
    a.imageSmoothingQuality = b.imageSmoothingQuality = 'medium';
    a.setTransform(s, 0, 0, s, 0, 0); face(R, a, m, img, ls); a.setTransform(1, 0, 0, 1, 0, 0);
    var top = R.head[1] / R.h, bot = R.head[3] / R.h, span = bot - top, jy = m.jy, jx = m.jx, hx = m.hx * (R.soft || 1), hy = m.hy * (R.soft || 1), ph = m.t * 0.5;
    var lean = function (v) { var u = clamp((bot - v) / span, 0, 1); return hx * 0.10 * u * u; };
    var m0 = 300 / R.h, m1 = 446 / R.h;
    // pea: alumine kolmandik (põsed, lõug) vajub ja loksub, ülaosa jääb kergelt järele
    var chub = function (v) { var u = clamp((v - top) / span, 0, 1); return u < 0.45 ? 0 : Math.sin((u - 0.45) / 0.55 * Math.PI); };
    var wide = m.sink * 0.62 * clamp(Math.cos(ang) * 2 - 1, 0, 1);   // raskus surub põsed laiali
    warp(A, b, w, h, function (v) { var q = chub(v); return [lean(v) + jx * 0.35 * q, 1 + jy * 0.5 * q + wide * q]; }, function (v) {
      var u = clamp((v - m0) / (m1 - m0), 0, 1);   // suu vahetus: lõug venib korra ja vetrub paika, kontuur jääb terveks
      return clamp(v + jy * 0.14 * chub(v) - m.mo * 0.16 * Math.sin(u * u * Math.PI), 0, 1);
    });
    // juuksed eraldi: tukk püsib laubal, latv kõigub ja tõuseb, külgedel lainetab
    a.clearRect(0, 0, w + 1, h + 1); a.setTransform(s, 0, 0, s, 0, 0); part(R, a, 'hair', img, ls, 1);
    if (R.s.glass) {   // prillid: hüppavad tabamusel ja maandumisel, pekstud näol vajuvad viltu
      a.save(); a.translate(156 + m.gl * 5, 243 + m.gy2); a.rotate(m.gr); a.translate(-156, -243); part(R, a, 'glass', img, ls, 1); a.restore();
    }
    a.globalAlpha = 1; a.setTransform(1, 0, 0, 1, 0, 0);
    var q = R.s.hair, root0 = (q[5] + q[3] * 0.52) / R.h, hs = root0 - q[5] / R.h, amp = Math.min(1, Math.abs(hx) * 8 + Math.abs(hy) * 6);
    warp(A, b, w, h, function (v) {
      var u = (root0 - v) / hs, up = clamp(u, 0, 1.4), dn = clamp(-u, 0, 1);
      return [lean(v) + hx * (0.30 * Math.pow(up, 1.5) + 0.10 * dn * dn) + amp * 0.006 * Math.sin(ph + v * 34) * (up + dn), 1 + Math.abs(hy) * 0.10 * up];
    }, function (v) { var u = (root0 - v) / hs; return u > 0 ? root0 - (root0 - v) / (1 + hy * 0.9) : v; });

    // elu: hingamine, kalle, värin; pöördepunkt on tegelase all
    var sd = m.seed, br = 0, rot = 0, t = m.t, S = m.state;
    if (!reduced) {
      var g = step + sd;
      br = 0.022 * Math.sin(g * 0.06); rot = 0.035 * Math.sin(g * 0.027) + m.gx * 0.025;
      if (S === 'smug') { rot += 0.05 * Math.sin(t * 0.06); br += 0.02 * Math.abs(Math.sin(t * 0.37)) * (t > 26 && t < 70 ? 1 : 0.2); }
      else if (S === 'scared') { dx = Math.sin(t * 1.9) * r * 0.028; br -= 0.03; }
      else if (S === 'hit') { br += 0.15 * Math.exp(-t / 12) * Math.sin(t * 0.8); rot += 0.10 * Math.exp(-t / 16) * Math.sin(t * 0.5); }
      else if (S === 'angry') { dx = Math.sin(g * 1.3) * r * 0.012; br += 0.025 * Math.sin(g * 0.15); }
      else if (S === 'hurt') rot += 0.07 * Math.sin(g * 0.045);
    }
    br += m.st + m.jy * 0.25; rot *= 1 - 0.5 * heavy;

    // maailma telgedes: raskus mõjub alati alla, ka siis, kui pea on viltu veerenud
    if (!m.out) { m.out = document.createElement('canvas'); m.og = m.out.getContext('2d'); }
    if (m.out.width !== m.out.height || m.out.width < n2 || m.out.width > n2 * 1.6) m.out.width = m.out.height = n2 + 8;
    if (C.width < n2 || C.height < n2) C.width = C.height = n2;
    var g2 = m.og, sit = m.sink > 0.004; if (!sit) { g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(0, 0, n2 + 1, n2 + 1); } var tg = sit ? c2 : g2;
    tg.setTransform(1, 0, 0, 1, 0, 0); tg.clearRect(0, 0, n2 + 1, n2 + 1); tg.imageSmoothingQuality = 'medium';
    tg.setTransform(P, 0, 0, P, o2, o2); tg.translate(dx, r); tg.rotate(rot); tg.scale(1 / (1 + br), 1 + br); tg.translate(0, -r); tg.rotate(ang);
    tg.drawImage(B, 0, 0, w, h, -(R.head[0] + R.head[2]) / 2 * k, r * 1.05 - R.head[3] * k, w / s * k, h / s * k);
    if (sit) settle(g2, n2, o2, rr, m.sink * rr, wide * 0.8, Math.cos(ang) < 0.85);
    m.dx = dx;
    }
    dx = m.dx;
    ctx.save(); ctx.rotate(-ang);
    if (heavy > 0.05 && m.still > 3) {   // kontaktivari ainult siis, kui ta päriselt istub
      var al0 = ctx.globalAlpha; ctx.globalAlpha = al0 * 0.26 * heavy; ctx.fillStyle = '#2a1420'; ctx.beginPath(); ctx.ellipse(dx, r * 1.045, r * (0.5 + m.sink * 1.6), r * 0.055, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = al0; }
    ctx.save(); ctx.rotate(ang); fxDraw(R, ctx, m, img, ls, false, r); ctx.restore();
    ctx.drawImage(m.out, 0, 0, n2, n2, -o2 / P, -o2 / P, n2 / P, n2 / P);
    fxDraw(R, ctx, m, img, ls, true, r, ang);
    ctx.restore(); return true;
  }

  root.SlingRig = { draw: draw, rigs: RIGS, expr: EXPR, list: function () { return all; }, reset: function () { mem = {}; all = []; } };
})(typeof window !== 'undefined' ? window : this);
