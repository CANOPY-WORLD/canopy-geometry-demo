// shopn_84 | b_8_1 | ENU metres, Z up. Height controls and survey epochs in evidence/shopn_84.
// Origin: tile centre > landmark pivot > named assemblies. Repeated parts use one prototype. Details and finishes are illustrative.
export default function build({group,box,extrude,pattern}){
return group("shopn_84",[
  group("assembly",[
    group("FillingStationShop", [
        extrude("AngledShop_1",[[5.205,-3.618],[-5.338,-3.618],[-5.087,3.613],[1.29,3.437]],3.909,[],"#c9bda9").at(0,0,0,0),
        extrude("StoreTop_1",[[-5.087,3.613],[-0.381,3.483],[-0.381,-3.618],[-5.338,-3.618]],1.989,[],"#99938b").at(0,0,3.849,0),
        extrude("Clerestory_1",[[-4.82,2.259],[-1.261,2.259],[-1.261,-3.117],[-4.82,-3.117]],0.316,[],"#75868a").at(0,0,5.746,0),
        extrude("Edge_1",[[-5.338,-3.618],[-5.087,3.613],[1.29,3.437],[5.205,-3.618]],0.3,[[[-5.171,-3.457],[4.932,-3.457],[1.194,3.278],[-4.931,3.447]]],"#e3ddd0").at(0,0,3.857,0)
    ]).at(0,0,0,0),
    group("ForecourtShop", [
        box("ShopDoorReveal_1",1.216,0.245,2.368,"#35545a").at(-0.0663,-3.581,0.093,-0.0),
        pattern("ShopDoorFrame_1", box("unit",0.101,0.126,2.368,"#c9c3ac"), [
          ["i1",-0.6743,-3.696,0.093,-0.0], ["i2",-0.0663,-3.696,0.093,-0.0], ["i3",0.5417,-3.696,0.093,-0.0]
        ]),
        box("ShopDoorCrossbar_1",1.251,0.147,0.096,"#c9c3ac").at(-0.0663,-3.705,1.94,-0.0),
        box("ShopDoorThreshold_1",1.391,0.369,0.128,"#c9c3ac").at(-0.0663,-3.702,0.093,-0.0),
        pattern("ShopDoorHandle_1", box("unit",0.055,0.111,0.632,"#c9c3ac"), [
          ["i1",-0.2013,-3.747,0.843,-0.0], ["i2",0.0687,-3.747,0.843,-0.0]
        ]),
        pattern("GlassUnit_1", box("unit",1.436,0.149,1.836,"#3b555a"), [
          ["i1",-3.4916,-3.642,0.777,-0.0], ["i2",-1.7131,-3.642,0.777,-0.0], ["i3",1.5804,-3.642,0.777,-0.0], ["i4",3.3589,-3.642,0.777,-0.0]
        ]),
        pattern("Mullion_1", box("unit",0.07,0.043,1.862,"#ccc6bb"), [
          ["i1",-3.4916,-3.707,0.771,-0.0], ["i2",-1.7131,-3.707,0.771,-0.0], ["i3",1.5804,-3.707,0.771,-0.0], ["i4",3.3589,-3.707,0.771,-0.0]
        ]),
        pattern("Rail_1", box("unit",1.44,0.057,0.063,"#ccc6bb"), [
          ["i1",-3.4916,-3.713,2.181,-0.0], ["i2",-1.7131,-3.713,2.181,-0.0], ["i3",1.5804,-3.713,2.181,-0.0], ["i4",3.3589,-3.713,2.181,-0.0]
        ]),
        pattern("Frame_1", box("unit",0.106,0.133,2.108,"#ebe7dc"), [
          ["i1",-4.3808,-3.674,0.661,-0.0], ["i2",-2.6023,-3.674,0.661,-0.0], ["i3",-0.8238,-3.674,0.661,-0.0], ["i4",0.6912,-3.674,0.661,-0.0],
          ["i5",2.4697,-3.674,0.661,-0.0], ["i6",4.2482,-3.674,0.661,-0.0]
        ]),
        box("Canopy_1",8.861,0.183,0.246,"#4b605f").at(-0.0663,-3.671,2.886,-0.0),
        box("Eave_1",8.861,0.179,0.081,"#e9e4d9").at(-0.0663,-3.684,3.143,-0.0)
    ]).at(0,0,0,0)
  ]).at(-68.9885,136.5664,0,16.3239)
]).at(4500,-2500,0).annotate({"title":"Shop’N Drive","attribution":"Overture Maps 2026-10-21.0, Microsoft ML Buildings, © OpenStreetMap contributors (ODbL 1.0, openstreetmap.org/copyright). LiDAR © Environment Agency copyright and/or database right 2017–2023, epochs as recorded per group (OGL v3). See local dimension register."})
}
