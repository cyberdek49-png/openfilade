"""Splits the Kokoro ONNX model in two so that rhythm, melody and energy can be edited between the halves:
   kokoro_prosody.onnx   tokens, style, speed            -> durations (frames of 25 ms), f0 (Hz, 12.5 ms), energy (log)
   kokoro_voice.onnx     tokens, style, durations, f0, energy -> audio 24 kHz
The network itself then speaks louder, higher or with another rhythm; no signal processing touches the voice.
usage: split_kokoro.py model.onnx OUTDIR"""
import os, sys
import onnx
from onnx import TensorProto, helper

DUR, F0, EN = '/Round_output_0', '/If_output_0', '/If_1_output_0'


def refs(node):
    """names a node needs, including outer names used inside its sub-graphs"""
    out = set(node.input)
    for a in node.attribute:
        for g in ([a.g] if a.type == onnx.AttributeProto.GRAPH else list(a.graphs)):
            made = {i.name for i in g.input} | {i.name for i in g.initializer}
            for n in g.node:
                out |= refs(n) - made
                made |= set(n.output)
            out |= {o.name for o in g.output} - made
    return out


def prune(m, inputs, outputs, path):
    g = m.graph
    prod = {o: n for n in g.node for o in n.output}
    init = {i.name: i for i in g.initializer}
    need, todo, keep = set(), list(outputs), set()
    while todo:
        x = todo.pop()
        if x in need or not x:
            continue
        need.add(x)
        if x in inputs or x not in prod:
            continue
        n = prod[x]
        if id(n) in keep:
            continue
        keep.add(id(n))
        todo += list(refs(n))
    nodes = [n for n in g.node if id(n) in keep]
    vi = []
    for n, (t, s) in inputs.items():
        vi.append(helper.make_tensor_value_info(n, t, s))
    vo = [helper.make_tensor_value_info(n, TensorProto.FLOAT, None) for n in outputs]
    ng = helper.make_graph(nodes, 'part', vi, vo, [init[x] for x in need if x in init])
    nm = helper.make_model(ng, opset_imports=m.opset_import, ir_version=m.ir_version)
    for p in m.metadata_props:
        q = nm.metadata_props.add(); q.key, q.value = p.key, p.value
    onnx.save(nm, path)
    print(path, len(nodes), 'nodes', round(os.path.getsize(path) / 1e6), 'MB')


if __name__ == '__main__':
    m = onnx.load(sys.argv[1])
    os.makedirs(sys.argv[2], exist_ok=True)
    F, I = TensorProto.FLOAT, TensorProto.INT64
    base = {'tokens': (I, [1, None]), 'style': (F, [1, 256])}
    prune(m, dict(base, speed=(F, [1])), [DUR, F0, EN], os.path.join(sys.argv[2], 'kokoro_prosody.onnx'))
    prune(m, dict(base, **{DUR: (F, None), F0: (F, None), EN: (F, None)}), ['audio'], os.path.join(sys.argv[2], 'kokoro_voice.onnx'))
