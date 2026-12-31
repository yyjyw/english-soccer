import gzip,struct,json,sys
import numpy as np
import os
A=os.environ.get('MHDATA','work/ara3d-data/package/assets')+'/'   # npm pack ara3d-data 를 푼 곳(CC0)
def raw(f): return gzip.decompress(open(A+f,'rb').read())
D={'Uint32Array':np.uint32,'Float32Array':np.float32,'Uint8Array':np.uint8,'Int16Array':np.int16,'Uint16Array':np.uint16,'Int32Array':np.int32,'Int8Array':np.int8,'Float64Array':np.float64}
def pack(f):
    b=raw(f);n=struct.unpack('<I',b[4:8])[0];h=json.loads(b[8:8+n]);o=8+n
    return h['meta'],{a['name']:np.frombuffer(b,D[a['type']],a['length'],o+a['offset']).copy() for a in h['arrays']}
