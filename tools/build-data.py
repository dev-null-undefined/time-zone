#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["shapely"]
# ///
"""Makes data.js: the cities, how many people live by each clock, and when each clock reaches the New Year.

Run it every December, after the year's last time zone changes: tools/build-data.py [year]
It downloads about 50 MB into .cache/ and needs zic (from tzdata or glibc).

- IANA time zone database, latest release: the offsets (public domain)
- timezone-boundary-builder, latest release: which clock a city is on (ODbL, (c) OpenStreetMap contributors)
- Natural Earth 5.1.2: cities and populations (public domain)
"""
import collections, datetime as dt, io, json, pathlib, subprocess, sys, tarfile, urllib.request, zipfile, zoneinfo
from shapely.geometry import Point, shape
from shapely.strtree import STRtree

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = ROOT / '.cache'
YEAR = int(sys.argv[1]) if len(sys.argv) > 1 else dt.date.today().year + 1
WORLD = 8_335_000_000  # people on 1 January 2027 (UN World Population Prospects 2024); Natural Earth's countries are of 2019
NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/'
SHORT = {'United States of America': 'United States', 'Federated States of Micronesia': 'Micronesia', 'Congo (Kinshasa)': 'DR Congo', 'Congo (Brazzaville)': 'Congo',
         'Democratic Republic of the Congo': 'DR Congo', 'Bosnia and Herzegovina': 'Bosnia', 'Czech Republic': 'Czechia', 'United Republic of Tanzania': 'Tanzania'}
# Places with a midnight of their own that Natural Earth leaves out: name, country, its codes, people, zone
SMALL = [('Kiritimati', 'Kiribati', 'KIR', 'KI', 7400, 'Pacific/Kiritimati'), ('Waitangi', 'Chatham Islands', 'NZL', 'NZ', 300, 'Pacific/Chatham'), ('Eucla', 'Australia', 'AUS', 'AU', 50, 'Australia/Eucla'),
         ('Lord Howe Island', 'Australia', 'AUS', 'AU', 380, 'Australia/Lord_Howe'), ('Kingston', 'Norfolk Island', 'NFK', 'NF', 2200, 'Pacific/Norfolk'), ('Taiohae', 'Marquesas Islands', 'PYF', 'PF', 2200, 'Pacific/Marquesas'),
         ('Rikitea', 'Gambier Islands', 'PYF', 'PF', 1500, 'Pacific/Gambier'), ('Adak', 'United States of America', 'USA', 'US', 170, 'America/Adak'), ('Adamstown', 'Pitcairn', 'PCN', 'PN', 40, 'Pacific/Pitcairn'),
         ('Saint-Pierre', 'Saint Pierre and Miquelon', 'SPM', 'PM', 5400, 'America/Miquelon'), ('Alofi', 'Niue', 'NIU', 'NU', 1000, 'Pacific/Niue')]


def get(url, name):
    f = CACHE / name
    if not f.exists():
        CACHE.mkdir(exist_ok=True)
        print('downloading', url)
        f.write_bytes(urllib.request.urlopen(url, timeout=120).read())
    return f.read_bytes()


def offsets():
    src, out = CACHE / 'tz', CACHE / 'zoneinfo'
    tarfile.open(fileobj=io.BytesIO(get('https://data.iana.org/time-zones/tzdata-latest.tar.gz', 'tzdata.tar.gz'))).extractall(src, filter='data')
    subprocess.run(['zic', '-d', out, *(src / f for f in ('africa', 'antarctica', 'asia', 'australasia', 'europe', 'northamerica', 'southamerica', 'etcetera', 'backward'))], check=True)
    zoneinfo.reset_tzpath([str(out)])
    print('time zones', (src / 'version').read_text().strip())
    return lambda zone, y: dt.datetime(y, 1, 1, tzinfo=zoneinfo.ZoneInfo.no_cache(zone)).utcoffset().total_seconds() / 3600


def main():
    offset = offsets()
    zf = zipfile.ZipFile(io.BytesIO(get('https://github.com/evansiroky/timezone-boundary-builder/releases/latest/download/timezones-now.geojson.zip', 'zones.zip')))
    zones = json.loads(zf.read(zf.namelist()[0]))['features']
    names, shapes = [z['properties']['tzid'] for z in zones], [shape(z['geometry']) for z in zones]
    tree = STRtree(shapes)

    def zone(p):
        return next((names[i] for i in tree.query(p) if shapes[i].contains(p)), None) or names[tree.nearest(p)]

    small = {(s[0], s[2]) for s in SMALL}
    rows = [dict(n=' '.join(p['NAME'].split()), c=p['ADM0NAME'], a=p['ADM0_A3'], cc=p['ISO_A2'], pop=max(p['POP_MAX'], 0), top='Admin-0 capital' in p['FEATURECLA'] or p['SCALERANK'] <= 3, z=zone(Point(f['geometry']['coordinates'][:2])))
            for f in json.loads(get(NE + 'ne_10m_populated_places.geojson', 'places.geojson'))['features'] for p in [f['properties']] if p['ADM0_A3'] != 'ATA' and (p['NAME'], p['ADM0_A3']) not in small]
    rows += [dict(n=n, c=c, a=a, cc=cc, pop=pop, top=True, z=z) for n, c, a, cc, pop, z in SMALL]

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
    zi, ci = {z: i for i, z in enumerate(zs)}, {c: i for i, c in enumerate(cs)}
    later = {y: d for y in range(YEAR + 1, YEAR + 14) if (d := {zi[z]: offset(z, y) for z in zs if offset(z, y) != offset(z, YEAR)})}
    out = dict(zones=[[z, offset(z, YEAR), round(people[z])] for z in zs], later=later, countries=cs, cities=[[r['n'], ci[place(r)], r['pop'], zi[r['z']]] for r in keep])
    (ROOT / 'data.js').write_text('// Places, people and midnights. Made by tools/build-data.py: do not edit.\n// Which clock a city is on: timezone-boundary-builder, (c) OpenStreetMap contributors, ODbL 1.0 (opendatacommons.org/licenses/odbl).\nwindow.NY = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print(len(keep), 'cities,', len({offset(z, YEAR) for z in zs}), 'midnights of', YEAR)


main()
