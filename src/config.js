// The approved template is fixed. These are not user-editable settings.
export const TEMPLATE = Object.freeze({
  width: 360,
  height: 640,
  year: 2026,
  duration: 18,
  introEnd: 1.8,
  monthsEnd: 15.6,
  monthDuration: 1.15,
  swipeStart: 0.72,
  swipeDuration: 0.28,
  activeChange: 0.86,
});

export const OUTPUT = Object.freeze({ width: 1080, height: 1920, frameRate: 30 });
export const MONTHS = Object.freeze(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);
export const FULL_MONTHS = Object.freeze(['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']);
export const SAMPLE_COLORS = Object.freeze([
  ['#8daac0', '#e1e7e5', '#526d83'], ['#d59c9f', '#f4d6b9', '#93636e'],
  ['#a8b8a0', '#f1c9d4', '#647f69'], ['#a4c6d5', '#f3e2bb', '#739779'],
  ['#829e78', '#e0d9a8', '#526c49'], ['#77b9c9', '#e6d5a9', '#438b9e'],
  ['#77b0dc', '#f2d8a2', '#32769c'], ['#c3a478', '#f3d7a6', '#88785e'],
  ['#9da8ac', '#ead8b9', '#68796d'], ['#ba8d65', '#f1d0a3', '#86583c'],
  ['#8d91a2', '#d8c3b6', '#565d75'], ['#8ea8b8', '#f0e3d7', '#566b80'],
].map(Object.freeze));
