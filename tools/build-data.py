#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["certifi", "shapely>=2.1"]
# ///
"""Makes data.js: the cities, how many people live by each clock, when each clock reaches the New Year, and the globe.

Run it every December, after the year's last time zone changes: tools/build-data.py [year]
It downloads about 50 MB into .cache/ and needs zic (from tzdata or glibc).

- IANA time zone database, latest release: the offsets (public domain)
- timezone-boundary-builder, latest release: which clock a city is on (ODbL, (c) OpenStreetMap contributors)
- Natural Earth 5.1.2: cities, populations and coasts (public domain)
"""
import collections, datetime as dt, io, json, pathlib, ssl, subprocess, sys, tarfile, urllib.request, zipfile, zoneinfo
import certifi, shapely
from shapely.geometry import Point, shape
from shapely.strtree import STRtree

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = ROOT / '.cache'
YEAR = int(sys.argv[1]) if len(sys.argv) > 1 else dt.date.today().year + 1
WORLD = 8_335_000_000  # people on 1 January 2027 (UN World Population Prospects 2024); Natural Earth's countries are of 2019
NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/'
SHORT = {'United States of America': 'United States', 'Federated States of Micronesia': 'Micronesia', 'Congo (Kinshasa)': 'DR Congo', 'Congo (Brazzaville)': 'Congo',
         'Democratic Republic of the Congo': 'DR Congo', 'Bosnia and Herzegovina': 'Bosnia', 'Czech Republic': 'Czechia', 'United Republic of Tanzania': 'Tanzania'}
# Places with a midnight of their own that Natural Earth leaves out: name, country, its codes, people, zone, longitude, latitude
SMALL = [('Kiritimati', 'Kiribati', 'KIR', 'KI', 7400, 'Pacific/Kiritimati', -157.4, 1.9), ('Waitangi', 'Chatham Islands', 'NZL', 'NZ', 300, 'Pacific/Chatham', -176.6, -43.95), ('Eucla', 'Australia', 'AUS', 'AU', 50, 'Australia/Eucla', 128.9, -31.7),
         ('Lord Howe Island', 'Australia', 'AUS', 'AU', 380, 'Australia/Lord_Howe', 159.1, -31.5), ('Kingston', 'Norfolk Island', 'NFK', 'NF', 2200, 'Pacific/Norfolk', 168, -29.1), ('Taiohae', 'Marquesas Islands', 'PYF', 'PF', 2200, 'Pacific/Marquesas', -140.1, -8.9),
         ('Rikitea', 'Gambier Islands', 'PYF', 'PF', 1500, 'Pacific/Gambier', -135, -23.1), ('Adak', 'United States of America', 'USA', 'US', 170, 'America/Adak', -176.6, 51.9), ('Adamstown', 'Pitcairn', 'PCN', 'PN', 40, 'Pacific/Pitcairn', -130.1, -25.1),
         ('Saint-Pierre', 'Saint Pierre and Miquelon', 'SPM', 'PM', 5400, 'America/Miquelon', -56.2, 46.8), ('Alofi', 'Niue', 'NIU', 'NU', 1000, 'Pacific/Niue', -169.9, -19.1)]


def get(url, name):
    f = CACHE / name
    if not f.exists():
        CACHE.mkdir(exist_ok=True)
        print('downloading', url)
        f.write_bytes(urllib.request.urlopen(url, timeout=120, context=ssl.create_default_context(cafile=certifi.where())).read())
    return f.read_bytes()


def offsets():
    src, out = CACHE / 'tz', CACHE / 'zoneinfo'
    tarfile.open(fileobj=io.BytesIO(get('https://data.iana.org/time-zones/tzdata-latest.tar.gz', 'tzdata.tar.gz'))).extractall(src, filter='data')
    subprocess.run(['zic', '-d', out, *(src / f for f in ('africa', 'antarctica', 'asia', 'australasia', 'europe', 'northamerica', 'southamerica', 'etcetera', 'backward'))], check=True)
    zoneinfo.reset_tzpath([str(out)])
    print('time zones', (src / 'version').read_text().strip())
    return lambda zone, y: dt.datetime(y, 1, 1, tzinfo=zoneinfo.ZoneInfo.no_cache(zone)).utcoffset().total_seconds() / 3600


def outlines(names, shapes):
    """The land of each clock for the globe, coarse: {zone: [ring, ...]}, a ring being its first point and then the steps
    from point to point, all in tenths of a degree. Neighbours keep the same border (coverage_simplify)."""
    land = shapely.union_all([shape(f['geometry']).buffer(0) for f in json.loads(get(NE + 'ne_50m_land.geojson', 'land.geojson'))['features']])
    # Antarctica belongs to nobody's midnight, only to its stations' clocks.
    ice = shapely.box(-180, -90, 180, -60)
    land, south = land.difference(ice), land.intersection(ice)
    areas = lambda g: shapely.union_all([p for p in shapely.get_parts(shapely.get_parts(g)) if p.geom_type == 'Polygon'])
    # Zones overlap a little once simplified on their own, and a coverage must not: each takes what is left.
    rough, left = [], land
    for s in shapes:
        s = areas(shapely.make_valid(shapely.simplify(s, .02)))
        rough.append(areas(shapely.set_precision(s.intersection(left), .01)))
        left = areas(left.difference(s))
    names, rough = zip(*((n, g) for n, g in zip(names, rough) if not g.is_empty))
    out = {}
    for name, g in [*zip(names, shapely.coverage_simplify(rough, .45)), (None, south.simplify(.45))]:
        rings = []
        for p in shapely.get_parts(g):
            if p.geom_type != 'Polygon' or p.area < .35:
                continue
            for ring in [p.exterior, *(r for r in p.interiors if abs(shapely.Polygon(r).area) > .6)]:
                pts = [(round(x * 10), round(y * 10)) for x, y in ring.coords[:-1]]
                pts = [q for i, q in enumerate(pts) if q != pts[i - 1]]
                if len(pts) > 2:
                    rings.append([v for i, q in enumerate(pts) for v in (q if not i else (q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]))])
        if rings:
            out[name] = rings
    return out


def main():
    offset = offsets()
    zf = zipfile.ZipFile(io.BytesIO(get('https://github.com/evansiroky/timezone-boundary-builder/releases/latest/download/timezones-now.geojson.zip', 'zones.zip')))
    zones = json.loads(zf.read(zf.namelist()[0]))['features']
    names, shapes = [z['properties']['tzid'] for z in zones], [shape(z['geometry']) for z in zones]
    tree = STRtree(shapes)

    def zone(p):
        return next((names[i] for i in tree.query(p) if shapes[i].contains(p)), None) or names[tree.nearest(p)]

    small = {(s[0], s[2]) for s in SMALL}
    rows = [dict(n=' '.join(p['NAME'].split()), c=p['ADM0NAME'], a=p['ADM0_A3'], cc=p['ISO_A2'], pop=max(p['POP_MAX'], 0), top='Admin-0 capital' in p['FEATURECLA'] or p['SCALERANK'] <= 3, xy=f['geometry']['coordinates'][:2], z=zone(Point(f['geometry']['coordinates'][:2])))
            for f in json.loads(get(NE + 'ne_10m_populated_places.geojson', 'places.geojson'))['features'] for p in [f['properties']] if p['ADM0_A3'] != 'ATA' and (p['NAME'], p['ADM0_A3']) not in small]
    rows += [dict(n=n, c=c, a=a, cc=cc, pop=pop, top=True, xy=(x, y), z=z) for n, c, a, cc, pop, z, x, y in SMALL]

    # Natural Earth has a few cities twice.
    rows = list({(r['n'], r['a'], r['z']): r for r in sorted(rows, key=lambda r: r['pop'])}.values())

    # A country's people, split over its clocks by the size of its cities.
    country = {f['properties']['ADM0_A3']: max(f['properties']['POP_EST'], 0) for f in json.loads(get(NE + 'ne_50m_admin_0_countries.geojson', 'countries.geojson'))['features']}
    grown = WORLD / sum(country.values())
    total, people, per_zone = collections.Counter(), collections.Counter(), collections.defaultdict(list)
    for r in rows:
        total[r['a']] += r['pop']
        per_zone[r['z']].append(r)
    for r in rows:
        people[r['z']] += grown * country.get(r['a'], 0) * r['pop'] / (total[r['a']] or 1)

    # The capitals, the big cities, the 14 largest on each clock and the 3 largest of each country.
    per_country = collections.defaultdict(list)
    for r in rows:
        per_country[r['a']].append(r)
    big = {id(r) for groups, n in ((per_zone, 14), (per_country, 3)) for rs in groups.values() for r in sorted(rs, key=lambda r: -r['pop'])[:n]}
    keep = sorted((r for r in rows if r['top'] or r['pop'] > 2.5e6 or id(r) in big), key=lambda r: (-r['pop'], r['n']))
    place = lambda r: (SHORT.get(r['c'], r['c']), 'XK' if r['c'] == 'Kosovo' else '' if r['cc'] == '-99' else r['cc'])
    zs, cs = sorted({r['z'] for r in keep}), sorted({place(r) for r in keep})
    lands = outlines(names, shapes)
    zi, ci = {z: i for i, z in enumerate(zs)}, {c: i for i, c in enumerate(cs)}
    later = {y: d for y in range(YEAR + 1, YEAR + 14) if (d := {zi[z]: offset(z, y) for z in zs if offset(z, y) != offset(z, YEAR)})}
    # Clocks that were changed in the last five years: a browser older than that has them wrong, and the page then knows better.
    ahead = lambda z: [offset(z, y) for y in range(YEAR, YEAR + 14)]
    moved = {}
    for f in sorted(p for p in (CACHE / 'zoneinfo').rglob('*') if p.is_file()):
        name = str(f.relative_to(CACHE / 'zoneinfo'))
        if any(offset(name, y) != offset(name, YEAR) for y in range(YEAR - 5, YEAR)) and (same := [z for z in zs if ahead(z) == ahead(name)]):
            moved[name] = zi[same[0]]
    out = dict(zones=[[z, offset(z, YEAR), round(people[z])] for z in zs], later=later, countries=cs, cities=[[r['n'], ci[place(r)], r['pop'], zi[r['z']], round(r['xy'][0], 1), round(r['xy'][1], 1)] for r in keep],
               shapes=[lands.get(z, []) for z in zs], empty=[r for z, rs in lands.items() if z not in zi for r in rs], moved=moved)
    (ROOT / 'data.js').write_text('// Places, people and midnights. Made by tools/build-data.py: do not edit.\n// Which clock a city is on, and the outlines of the globe: timezone-boundary-builder, (c) OpenStreetMap contributors, ODbL 1.0 (opendatacommons.org/licenses/odbl).\nwindow.NY = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print(len(keep), 'cities,', len({offset(z, YEAR) for z in zs}), 'midnights of', YEAR)


main()
