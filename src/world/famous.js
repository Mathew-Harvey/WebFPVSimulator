/*
 * famous.js: places worth a first flight, offered on the globe before
 * anything is typed: [name, region, latitude, longitude], and what a pilot
 * looks at from there where it is not one of ../maps/earth/landmarks.js,
 * which are looked at by themselves: a point, [latitude, longitude].
 *
 * They are found by name without asking anybody, so a slow search never
 * stands between a pilot and the pyramids, and the wide ones ("the Amazon")
 * have a spot of our own choosing: a map search puts a forest the size of a
 * continent on whatever is in the middle of it.
 *
 * This file is part of WebFPVSimulator.
 *
 * WebFPVSimulator is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at
 * your option) any later version.
 *
 * WebFPVSimulator is distributed in the hope that it will be useful, but
 * WITHOUT ANY WARRANTY, without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
 * General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with WebFPVSimulator. If not, see <https://www.gnu.org/licenses/>.
 */

export const FAMOUS = [
  ['The pyramids', 'Egypt', 29.9765, 31.1325],
  ['The Amazon rainforest', 'Brazil', -3.45, -62.2],
  ['The Red Sea', 'Egypt', 27.73, 34.255],
  ['Honolulu', 'Hawaii', 21.2765, -157.8255, [21.262, -157.806]],
  ['Fremantle', 'Western Australia', -32.056, 115.742],
  ['The Golden Gate', 'United States', 37.8068, -122.4745],
  ['Manhattan', 'United States', 40.7085, -73.999],
  ['The Eiffel Tower', 'France', 48.8566, 2.2975],
  ['Sydney Harbour', 'Australia', -33.8585, 151.2105],
  ['Mount Fuji', 'Japan', 35.5236, 138.7475, [35.3606, 138.7274]],
  ['Shibuya', 'Japan', 35.6595, 139.7005],
  ['Uluru', 'Australia', -25.352, 131.034, [-25.3444, 131.0369]],
  ['The Grand Canyon', 'United States', 36.0575, -112.139, [36.09, -112.13]],
  ['Rio de Janeiro', 'Brazil', -22.9453, -43.1962, [-22.9519, -43.2105]],
  ['The Taj Mahal', 'India', 27.1732, 78.0421],
  ['The Colosseum', 'Italy', 41.8913, 12.4903, [41.8902, 12.4922]],
  ['Stonehenge', 'England', 51.1782, -1.8264],
  ['Santorini', 'Greece', 36.4615, 25.3755, [36.405, 25.4]],
  ['Venice', 'Italy', 45.4337, 12.338, [45.434, 12.339]],
  ['The Matterhorn', 'Switzerland', 46.0095, 7.7, [45.9763, 7.6586]],
  ['Easter Island', 'Chile', -27.1262, -109.2755, [-27.1258, -109.2769]],
  ['The Sahara', 'Libya', 24.833, 10.333],
  ['Dubai', 'United Arab Emirates', 25.195, 55.273, [25.1972, 55.2744]],
  ['Machu Picchu', 'Peru', -13.1635, -72.545, [-13.156, -72.5465]],
];
