# Field check

Things only someone who rides these routes can confirm. 21 of the 48 stops are on the right
road or in the right district, but the exact stop isn't on any map we can use. The app tells riders to ask
for those.

For each one, stand where the vehicles load, drop a pin in any maps app and write down the coordinates and
the name people use. Then update it in `lib/network.ts`, remove `approx: true`, and delete its row here.

## Stops to confirm (busiest first)

| Stop | What the app says now | Current position | Lines |
| --- | --- | --- | --- |
| Gudu | the roadside at Gudu on Murtala Mohammed Expressway, just south of Apo Roundabout | [9.0079, 7.4885](https://www.openstreetmap.org/?mlat=9.0079&mlon=7.4885#map=17/9.0079/7.4885) | Gudu–Galadimawa–Lugbe; Area 1–Apo–Apo Resettlement; Gudu–Lokogoma keke |
| Karu | the roadside at Karu on the Abuja–Keffi Expressway | [9.023, 7.565](https://www.openstreetmap.org/?mlat=9.023&mlon=7.565#map=17/9.023/7.565) | Berger–Nyanya (Keffi Expressway); Area 1–Nyanya; Nyanya–Jabi |
| Area 11 | the Area 11 junction, Garki II | [9.043, 7.504](https://www.openstreetmap.org/?mlat=9.043&mlon=7.504#map=17/9.043/7.504) | Area 1–Nyanya; Central Area–Area 11–Asokoro |
| Mabushi | the roadside at Mabushi on Nnamdi Azikiwe Expressway | [9.0774, 7.4561](https://www.openstreetmap.org/?mlat=9.0774&mlon=7.4561#map=17/9.0774/7.4561) | Kubwa Expressway; Mabushi–Banex–Wuse Market |
| Wuye | the roadside at Wuye on Nnamdi Azikiwe Expressway | [9.0514, 7.4536](https://www.openstreetmap.org/?mlat=9.0514&mlon=7.4536#map=17/9.0514/7.4536) | Berger–Lugbe; Utako–Wuye–Durumi–Garki |
| Karmo | the main road at Karmo | [9.0556, 7.3748](https://www.openstreetmap.org/?mlat=9.0556&mlon=7.3748#map=17/9.0556/7.3748) | Berger–Karmo–Gwagwa; Life Camp–Idu |
| Mararaba | the roadside at Mararaba on the Abuja–Keffi Expressway | [9.029, 7.596](https://www.openstreetmap.org/?mlat=9.029&mlon=7.596#map=17/9.029/7.596) | Berger–Nyanya (Keffi Expressway); Area 1–Nyanya |
| Dutse Junction (Dawaki) | the roadside at Dutse junction on the Kubwa Expressway, by Dawaki | [9.1217, 7.3889](https://www.openstreetmap.org/?mlat=9.1217&mlon=7.3889#map=17/9.1217/7.3889) | Kubwa Expressway; Bwari Road |
| Maitama | the nearest main road in Maitama (cabs pass along Aguiyi Ironsi Street and Shehu Shagari Way) | [9.0901, 7.4908](https://www.openstreetmap.org/?mlat=9.0901&mlon=7.4908#map=17/9.0901/7.4908) | Berger–Banex–Maitama–Mpape |
| Durumi | the main road through Durumi | [9.0195, 7.4643](https://www.openstreetmap.org/?mlat=9.0195&mlon=7.4643#map=17/9.0195/7.4643) | Utako–Wuye–Durumi–Garki |
| Galadimawa | the main road at Galadimawa | [8.9946, 7.4239](https://www.openstreetmap.org/?mlat=8.9946&mlon=7.4239#map=17/8.9946/7.4239) | Gudu–Galadimawa–Lugbe |
| Lokogoma | the main Lokogoma road | [8.967, 7.465](https://www.openstreetmap.org/?mlat=8.967&mlon=7.465#map=17/8.967/7.465) | Gudu–Lokogoma keke |
| Apo Resettlement | the main road at Apo Resettlement | [8.9732, 7.5045](https://www.openstreetmap.org/?mlat=8.9732&mlon=7.5045#map=17/8.9732/7.5045) | Area 1–Apo–Apo Resettlement |
| Idu | the roadside by Idu metro station | [9.0464, 7.3428](https://www.openstreetmap.org/?mlat=9.0464&mlon=7.3428#map=17/9.0464/7.3428) | Life Camp–Idu |
| Mpape | the main road in Mpape | [9.1447, 7.4927](https://www.openstreetmap.org/?mlat=9.1447&mlon=7.4927#map=17/9.1447/7.4927) | Berger–Banex–Maitama–Mpape |
| Masaka | the roadside at Masaka on the Abuja–Keffi Expressway | [9.005, 7.6736](https://www.openstreetmap.org/?mlat=9.005&mlon=7.6736#map=17/9.005/7.6736) | Berger–Nyanya (Keffi Expressway) |
| Kubwa Junction | the roadside at Kubwa on the Kubwa Expressway | [9.1438, 7.3414](https://www.openstreetmap.org/?mlat=9.1438&mlon=7.3414#map=17/9.1438/7.3414) | Kubwa Expressway |
| Suleja | the main road in Suleja | [9.1758, 7.1808](https://www.openstreetmap.org/?mlat=9.1758&mlon=7.1808#map=17/9.1758/7.1808) | Kubwa Expressway |
| Gwagwa | the main road at Gwagwa | [9.0896, 7.2857](https://www.openstreetmap.org/?mlat=9.0896&mlon=7.2857#map=17/9.0896/7.2857) | Berger–Karmo–Gwagwa |
| Dutse Alhaji | the main road in Dutse Alhaji | [9.1417, 7.3726](https://www.openstreetmap.org/?mlat=9.1417&mlon=7.3726#map=17/9.1417/7.3726) | Bwari Road |
| Bwari | the main road in Bwari town | [9.2799, 7.3822](https://www.openstreetmap.org/?mlat=9.2799&mlon=7.3822#map=17/9.2799/7.3822) | Bwari Road |

## Lines with no published fare

These use the general distance estimate. Ask what people pay end to end, and whether it's a bus or a cab.

| Line | From | To | Vehicle in the app |
| --- | --- | --- | --- |
| Bwari Road | Dutse Junction (Dawaki) | Bwari | bus |
| Area 1–Nyanya | Area 1 | Mararaba | bus |
| Nyanya–Karshi Road | Nyanya | Jikwoyi | bus |
| Airport Road | Area 1 | Gwagwalada | bus |
| Kuje–Gwagwalada | Kuje | Gwagwalada | bus |
| Berger–Life Camp–Gwarinpa | Berger Junction | Gwarinpa | bus |
| Life Camp–Idu | Jabi / Utako Motor Park | Idu | taxi |
| Berger–Banex–Maitama–Mpape | Berger Junction | Mpape | taxi |
| Mabushi–Banex–Wuse Market | Mabushi | Wuse Market | taxi |
| Central Area–Area 11–Asokoro | Federal Secretariat | AYA Junction | taxi |
| Airport taxis | Lugbe | Nnamdi Azikiwe Airport | taxi |

## Questions

- Are the published fares still right? Each one and its source is in `lib/network.ts`.
- Do vehicles really run each line end to end, or do people change somewhere?
- Newspapers mention these as single trips, but the app has no direct line for them yet: Life Camp–Wuse Market
  (₦800), Mpape–Jabi (₦1,000–1,200), Lugbe–Federal Secretariat (₦700), Lugbe–Wuse (₦1,000–1,200),
  Apo Roundabout–Dei-Dei (₦1,600), Area 1–Ministers Hill (₦700). Is there a direct vehicle, and where does it load?
- Has the FCTA published its new map of keke and okada restrictions? If so, update `lib/zones.ts`.
