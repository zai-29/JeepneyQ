import time, platform
import dispatch as d


def ms(fn):
    """Run fn once and return how long it took in milliseconds."""
    t = time.perf_counter()
    fn()
    return (time.perf_counter() - t) * 1000


print(platform.platform(), "| Python", platform.python_version())

for n in (100, 1000, 10000):
    L = d.DispatchList()
    for i in range(n):                 # build a line of n units (not timed)
        L.add(str(i), "x", 0)
    print(n,
          round(ms(lambda: L.add("NEW", "x", 0)), 3),      # AddUnit (includes duplicate search)
          round(ms(lambda: L.compute_eta("NEW", 0)), 3),   # ComputeETA
          round(ms(lambda: L.snapshot(0)), 3),             # DisplayLine
          round(ms(lambda: L.remove("NEW")), 3),           # RemoveUnit (unit at the tail)
          round(ms(lambda: L.dispatch(0)), 3))             # DispatchNext