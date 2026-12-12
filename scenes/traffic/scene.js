// Generated scene source. Lengths in metres, Z up, yaw in degrees.
export default function build({group,box,cylinder,extrude,wall,dome,hip_roof,post,panel,pattern}) {
  return (
    group("traffic", [
      group("section_0", [
        box("part_0", 4.2, 1.8, 0.65, "#6b7f99").at(10.0, 0.0, 0.275, 90.0),
        box("part_12", 2.2, 1.6, 0.05, "#6b7f99").at(10.0, -0.35, 1.425, 90.0)
      ], "group"),
      group("section_1", [
        box("part_0", 2.3, 1.62, 0.55, "#3f5363").at(20.0, -0.35, 0.905, 90.0)
      ], "group"),
      group("section_2", [
        box("fit_0", 0.22, 0.64, 0.64, "#141414").at(29.22, -1.3, 0.0, 0.0),
        box("fit_1", 0.22, 0.64, 0.64, "#141414").at(29.22, 1.3, 0.0, 0.0),
        box("fit_2", 0.22, 0.64, 0.64, "#141414").at(30.78, -1.3, 0.0, 0.0),
        box("fit_3", 0.22, 0.64, 0.64, "#141414").at(30.78, 1.3, 0.0, 0.0)
      ], "group"),
      group("section_3", [
        box("part_0", 11.23, 2.52, 0.9, "#d6211f").at(40.0, 0.0, 0.35, 90.0),
        box("part_12", 11.23, 2.52, 0.55, "#d6211f").at(40.0, 0.0, 2.325, 90.0),
        box("part_24", 11.23, 2.52, 0.3, "#d6211f").at(40.0, 0.0, 4.09, 90.0)
      ], "group"),
      group("section_4", [
        box("part_36", 2.546, 1.2, 0.5, "#3f5363").at(50.0, -4.715, 2.35, 0.0),
        box("part_24", 2.546, 1.2, 0.5, "#3f5363").at(50.0, 4.715, 2.35, -0.0),
        box("part_0", 10.894, 2.47, 1.05, "#3f5363").at(50.0, 0.0, 1.275, 90.0),
        box("part_12", 10.894, 2.47, 1.0, "#3f5363").at(50.0, 0.0, 2.9, 90.0)
      ], "group"),
      group("section_5", [
        box("part_0", 1.4, 0.05, 0.3, "#ffcc00").at(60.0, 5.625, 3.8, -0.0)
      ], "group"),
      group("section_6", [
        box("fit_0", 0.3, 1.0, 1.0, "#141414").at(68.89, -2.615, 0.0, 0.0),
        box("fit_1", 0.3, 1.0, 1.0, "#141414").at(68.89, 3.215, 0.0, 0.0),
        box("fit_2", 0.3, 1.0, 1.0, "#141414").at(71.11, -2.615, 0.0, 0.0),
        box("fit_3", 0.3, 1.0, 1.0, "#141414").at(71.11, 3.215, 0.0, 0.0)
      ], "group")
    ], "group").annotate({"attribution":"CANOPY \u00b7 Procedural approximation | \u00a9 OpenStreetMap contributors \u00b7 ODbL","title":"Vehicle prototypes"})
  );
}
