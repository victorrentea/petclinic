# 100,000 owners: EXPLAIN ANALYZE (task 6.2)

Scratch schema in the dev PostgreSQL 16.2, 100k owners from `generate_series`, V4's collation and indexes, `ANALYZE`d. Statements as Hibernate sends them. Every one under 50 ms; the slowest is the no-match search forced onto a generic plan (24 ms), which Postgres's default `plan_cache_mode=auto` avoids.

```
### -- page 0, default sort (lastName empty), literal
Limit (actual time=0.011..0.014 rows=10 loops=1)
  Buffers: shared hit=4 read=3
  ->  Index Scan using owners_by_name on owners (actual time=0.010..0.013 rows=10 loops=1)
        Filter: (last_name ~~ '%'::text)
        Buffers: shared hit=4 read=3
Planning:
  Buffers: shared hit=50 read=3
Planning Time: 0.277 ms
Execution Time: 0.024 ms
### -- its count
Aggregate (actual time=7.806..7.807 rows=1 loops=1)
  ->  Seq Scan on owners (actual time=0.006..5.624 rows=100000 loops=1)
        Filter: (last_name ~~ '%'::text)
Planning Time: 0.055 ms
Execution Time: 7.848 ms
### -- lastName=Pot, literal
Limit (actual time=0.004..0.021 rows=10 loops=1)
  Buffers: shared hit=26
  ->  Index Scan using owners_by_name on owners (actual time=0.004..0.020 rows=10 loops=1)
        Filter: (last_name ~~ 'Pot%'::text)
        Rows Removed by Filter: 63
        Buffers: shared hit=26
Planning:
  Buffers: shared hit=19
Planning Time: 0.098 ms
Execution Time: 0.026 ms
### -- its count
Aggregate (actual time=2.388..2.389 rows=1 loops=1)
  ->  Bitmap Heap Scan on owners (actual time=0.740..2.128 rows=12500 loops=1)
        Filter: (last_name ~~ 'Pot%'::text)
        Heap Blocks: exact=1156
        ->  Bitmap Index Scan on owners_last_name_prefix (actual time=0.666..0.666 rows=12500 loops=1)
              Index Cond: ((last_name ~>=~ 'Pot'::text) AND (last_name ~<~ 'Pou'::text))
Planning Time: 0.074 ms
Execution Time: 2.416 ms
### -- city desc page 0
Limit (actual time=0.014..0.020 rows=10 loops=1)
  ->  Index Scan Backward using owners_by_city on owners (actual time=0.014..0.019 rows=10 loops=1)
        Filter: (last_name ~~ '%'::text)
Planning Time: 0.061 ms
Execution Time: 0.025 ms
### -- generic plan (what a JDBC server-prepared statement may switch to after 5 runs)
Limit (actual time=0.007..0.025 rows=10 loops=1)
  ->  Index Only Scan using owners_by_name on owners (actual time=0.007..0.024 rows=10 loops=1)
        Filter: (last_name ~~ like_escape($1, '\'::text))
        Rows Removed by Filter: 63
        Heap Fetches: 73
Planning Time: 0.044 ms
Execution Time: 0.038 ms
Limit (actual time=0.004..0.006 rows=10 loops=1)
  ->  Index Only Scan using owners_by_name on owners (actual time=0.004..0.005 rows=10 loops=1)
        Filter: (last_name ~~ like_escape($1, '\'::text))
        Heap Fetches: 10
Planning Time: 0.002 ms
Execution Time: 0.009 ms
### -- Zzzz literal
Limit (actual time=0.015..0.016 rows=0 loops=1)
  ->  Sort (actual time=0.015..0.015 rows=0 loops=1)
        Sort Key: first_name COLLATE "und-x-icu", last_name COLLATE "und-x-icu", id
        Sort Method: quicksort  Memory: 25kB
        ->  Index Scan using owners_last_name_prefix on owners (actual time=0.008..0.008 rows=0 loops=1)
              Index Cond: ((last_name ~>=~ 'Zzzz'::text) AND (last_name ~<~ 'Zzz{'::text))
              Filter: (last_name ~~ 'Zzzz%'::text)
Planning Time: 0.300 ms
Execution Time: 0.034 ms
### -- Zzzz generic plan
Limit (actual time=23.864..23.865 rows=0 loops=1)
  ->  Index Only Scan using owners_by_name on owners (actual time=23.863..23.863 rows=0 loops=1)
        Filter: (last_name ~~ like_escape($1, '\'::text))
        Rows Removed by Filter: 100000
        Heap Fetches: 100000
Planning Time: 0.051 ms
Execution Time: 23.881 ms
### -- Zzzz auto plan, 6th execution
Limit (actual time=0.006..0.006 rows=0 loops=1)
  ->  Sort (actual time=0.006..0.006 rows=0 loops=1)
        Sort Key: first_name COLLATE "und-x-icu", last_name COLLATE "und-x-icu", id
        Sort Method: quicksort  Memory: 25kB
        ->  Index Scan using owners_last_name_prefix on owners (actual time=0.005..0.005 rows=0 loops=1)
              Index Cond: ((last_name ~>=~ 'Zzzz'::text) AND (last_name ~<~ 'Zzz{'::text))
              Filter: (last_name ~~ 'Zzzz%'::text)
Planning Time: 0.034 ms
Execution Time: 0.010 ms
```
