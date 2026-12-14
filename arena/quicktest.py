import sys, time; sys.path.insert(0, '.')
import players as P
mv = [[7,7],[7,8],[8,7],[6,6],[9,7]]  # 흑 H8 I8 J8 (가로 셋), 백 H9 G7
for k in sys.argv[1:]:
    t = time.time(); out = P.PLAYERS[k]["ask"](P.prompt(mv), mv)
    print(k, f"{time.time()-t:.0f}s", P.parse(out), repr(out[-120:]))
