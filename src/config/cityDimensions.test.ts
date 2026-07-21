import { CITY_DIMENSIONS as city } from "./cityDimensions.js";

function check(value: unknown, message: string): void {
  if (!value) throw new Error(message);
}

check(Object.values(city).every((value) => value > 0), "every city measurement must be positive");
check(city.mainRoadWidth >= city.laneWidth * 4, "the main avenue must fit four lanes");
check(city.secondaryRoadWidth >= city.laneWidth * 2, "secondary roads must fit two lanes");
check(
  city.plotColumns * city.plotWidth + (city.plotColumns - 1) * city.buildingSpacing <= city.blockWidth,
  "plot columns must fit inside a block",
);
check(
  city.plotRows * city.plotDepth + (city.plotRows - 1) * city.buildingSpacing <= city.blockDepth,
  "plot rows must fit inside a block",
);
check(
  city.plotWidth > city.buildingSetback * 2 && city.plotDepth > city.buildingSetback * 2,
  "setbacks must leave a visible building footprint",
);
check(
  city.plotColumns * city.separatedPlotSize
    + (city.plotColumns - 1) * city.buildingSpacing <= city.blockWidth,
  "separated square plot columns must fit inside a block",
);
check(
  city.plotRows * city.separatedPlotSize
    + (city.plotRows - 1) * city.buildingSpacing <= city.blockDepth,
  "separated square plot rows must fit inside a block",
);
check(
  city.separatedPlotSize > city.buildingSetbackLeft + city.buildingSetbackRight
    && city.separatedPlotSize > city.buildingSetbackFront + city.buildingSetbackBack,
  "square-plot setbacks must leave a visible building footprint",
);
check(city.worldHalfWidth > city.districtRadius, "districts must remain inside world bounds");

console.log("central city measurement check passed");
