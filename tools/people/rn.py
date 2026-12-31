import bpy,numpy as np,math,os
# 간이 렌더: objs=[(verts,faces,uv or None,uvfaces,image/None/color)]
def scene(objs,cams,out,size=500,smooth=True,sub=0):
    bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
    for k,(V,F,UVs,UF,mat) in enumerate(objs):
        me=bpy.data.meshes.new('m');me.from_pydata([(x,-z,y) for x,y,z in V],[],[list(map(int,f)) for f in F]);
        if UVs is not None:
            u=me.uv_layers.new();u.data.foreach_set('uv',np.concatenate([UVs[f] for f in UF]).ravel().astype(np.float32))
        me.polygons.foreach_set('use_smooth',[smooth]*len(F))
        o=bpy.data.objects.new('o',me);S.collection.objects.link(o)
        if sub: q=o.modifiers.new('s','SUBSURF');q.levels=q.render_levels=sub
        M=bpy.data.materials.new('m');M.use_nodes=True;b=M.node_tree.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=.5
        if isinstance(mat,str):
            t=M.node_tree.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(os.path.abspath(mat));M.node_tree.links.new(t.outputs[0],b.inputs['Base Color'])
            if mat.endswith('png'): M.node_tree.links.new(t.outputs[1],b.inputs['Alpha'])
        else: b.inputs['Base Color'].default_value=(*mat,1)
        me.materials.append(M)
    w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.55,.6,.7,1)
    l=bpy.data.lights.new('l','SUN');l.energy=3;l.angle=.2;lo=bpy.data.objects.new('l',l);lo.rotation_euler=(.8,.3,-.4);S.collection.objects.link(lo)
    c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);S.collection.objects.link(co);S.camera=co
    S.render.engine='CYCLES';S.cycles.samples=12;S.cycles.use_denoising=True;S.cycles.max_bounces=2;S.render.resolution_x=S.render.resolution_y=size;S.render.threads_mode='FIXED';S.render.threads=3
    r=[]
    for i,(a,h,d,f) in enumerate(cams):
        a=math.radians(a);co.location=(math.sin(a)*d,-math.cos(a)*d,h);co.rotation_euler=(math.pi/2,0,a);c.angle=math.radians(f)
        p=f'{out}_{i}.png';S.render.filepath=os.path.abspath(p);bpy.ops.render.render(write_still=True);r.append(p)
    from PIL import Image
    I=[Image.open(p).convert('RGB') for p in r];W=Image.new('RGB',(size*len(I),size))
    for i,m in enumerate(I):W.paste(m,(i*size,0));os.remove(r[i])
    W.save(out+'.jpg',quality=90)
