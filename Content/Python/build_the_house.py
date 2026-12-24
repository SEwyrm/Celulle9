# THE HOUSE — production blockout generator for Unreal Engine 5.9
# Run from Tools > Execute Python Script in the Unreal Editor.
import unreal, os, math, random, struct, zlib, traceback

ROOT="/Game/THE_HOUSE"; TEX=ROOT+"/Textures"; MATS=ROOT+"/Materials"; MAPS=ROOT+"/Maps"
CUBE=unreal.load_asset("/Engine/BasicShapes/Cube.Cube")
CYL=unreal.load_asset("/Engine/BasicShapes/Cylinder.Cylinder")
SPHERE=unreal.load_asset("/Engine/BasicShapes/Sphere.Sphere")
CONE=unreal.load_asset("/Engine/BasicShapes/Cone.Cone")
V=unreal.Vector; R=unreal.Rotator
ASSETS=unreal.EditorAssetLibrary; TOOLS=unreal.AssetToolsHelpers.get_asset_tools(); EDIT=unreal.MaterialEditingLibrary
random.seed(317)

def mkdir(p): ASSETS.make_directory(p)
def png(path,w,h,pixels):
    raw=bytearray()
    for y in range(h):
        raw.append(0)
        for x in range(w): raw.extend(pixels[y*w+x])
    def chunk(tag,data): return struct.pack(">I",len(data))+tag+data+struct.pack(">I",zlib.crc32(tag+data)&0xffffffff)
    data=b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">2I5B",w,h,8,2,0,0,0))
    data+=chunk(b"IDAT",zlib.compress(bytes(raw),7))+chunk(b"IEND",b"")
    with open(path,"wb") as f: f.write(data)

def make_maps(name,kind,base):
    n=512; rng=random.Random(317+sum(map(ord,name))); heights=[0.0]*(n*n); albedo=[]
    for y in range(n):
        for x in range(n):
            noise=rng.random()
            if kind=="wood":
                grain=math.sin(y*.34+math.sin(x*.035)*3.2)*.5+math.sin(y*.09+x*.018)*.25
                h=.48+grain*.10+(noise-.5)*.035; v=int(max(0,min(255,base[0]+grain*23+(noise-.5)*15)))
                col=(v,int(v*.72),int(v*.49))
            elif kind=="plaster":
                h=.5+(noise-.5)*.11+math.sin(x*.09)*.012; v=int(max(0,min(255,base[0]+(noise-.5)*24)))
                col=(v,int(v*.96),int(v*.88))
            elif kind=="tile":
                edge=min(x%64,63-x%64,y%64,63-y%64); h=.48+(noise-.5)*.025+(.06 if edge<3 else 0)
                v=int(max(0,min(255,base[0]+(noise-.5)*12-(12 if edge<3 else 0)))); col=(v,int(v*.98),int(v*.92))
            elif kind=="concrete":
                crack=abs(math.sin(x*.04+math.sin(y*.025)*2)); h=.48+(noise-.5)*.13-(.12 if crack>.985 else 0)
                v=int(max(0,min(255,base[0]+(noise-.5)*28))); col=(v,int(v*.98),int(v*.94))
            elif kind=="metal":
                brushed=math.sin(y*.9)*.025; h=.48+brushed+(noise-.5)*.025
                v=int(max(0,min(255,base[0]+brushed*220+(noise-.5)*9))); col=(v,int(v*.99),int(v*.96))
            else:
                h=.48+(noise-.5)*.04; v=int(max(0,min(255,base[0]+(noise-.5)*16))); col=(v,int(v*.97),int(v*.93))
            heights[y*n+x]=h; albedo.append(tuple(max(0,min(255,c)) for c in col))
    normal=[]; orm=[]
    for y in range(n):
        for x in range(n):
            dx=(heights[y*n+min(n-1,x+1)]-heights[y*n+max(0,x-1)])*3
            dy=(heights[min(n-1,y+1)*n+x]-heights[max(0,y-1)*n+x])*3
            normal.append((int(max(0,min(255,128-dx*180))),int(max(0,min(255,128-dy*180))),250))
            orm.append((220,180 if kind not in ("metal",) else 105,225 if kind=="metal" else 0))
    folder=os.path.join(unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_saved_dir()),"THE_HOUSE_PBR")
    os.makedirs(folder,exist_ok=True); files=[]
    for suffix,data in (("A",albedo),("N",normal),("ORM",orm)):
        path=os.path.join(folder,name+"_"+suffix+".png"); png(path,n,n,data); files.append(path)
    return files

def import_tex(file,name,srgb):
    path=TEX+"/"+name
    if ASSETS.does_asset_exist(path): ASSETS.delete_asset(path)
    task=unreal.AssetImportTask(); task.filename=file; task.destination_path=TEX; task.destination_name=name
    task.automated=True; task.replace_existing=True; task.save=True; TOOLS.import_asset_tasks([task])
    tex=unreal.load_asset(path)
    if tex:
        try: tex.set_editor_property("srgb",srgb)
        except: pass
        ASSETS.save_loaded_asset(tex)
    return tex

def pbr(name,maps,tiling):
    path=MATS+"/"+name
    if ASSETS.does_asset_exist(path): ASSETS.delete_asset(path)
    mat=TOOLS.create_asset(name,MATS,unreal.Material,unreal.MaterialFactoryNew())
    tc=EDIT.create_material_expression(mat,unreal.MaterialExpressionTextureCoordinate,-900,-50)
    tc.set_editor_property("u_tiling",tiling); tc.set_editor_property("v_tiling",tiling)
    for tex,y,prop in ((maps[0],-240,unreal.MaterialProperty.MP_BASE_COLOR),(maps[1],40,unreal.MaterialProperty.MP_NORMAL)):
        node=EDIT.create_material_expression(mat,unreal.MaterialExpressionTextureSample,-600,y)
        node.set_editor_property("texture",tex); EDIT.connect_material_expressions(tc,"",node,"Coordinates")
        EDIT.connect_material_property(node,"RGB",prop)
    orm=EDIT.create_material_expression(mat,unreal.MaterialExpressionTextureSample,-600,320)
    orm.set_editor_property("texture",maps[2]); EDIT.connect_material_expressions(tc,"",orm,"Coordinates")
    for ch,prop,y in (("R",unreal.MaterialProperty.MP_AMBIENT_OCCLUSION,360),("G",unreal.MaterialProperty.MP_ROUGHNESS,500),("B",unreal.MaterialProperty.MP_METALLIC,640)):
        mask=EDIT.create_material_expression(mat,unreal.MaterialExpressionComponentMask,-250,y)
        mask.set_editor_property("r",ch=="R"); mask.set_editor_property("g",ch=="G"); mask.set_editor_property("b",ch=="B")
        EDIT.connect_material_expressions(orm,"RGB",mask,"Input"); EDIT.connect_material_property(mask,"",prop)
    EDIT.recompile_material(mat); ASSETS.save_loaded_asset(mat); return mat

def materials():
    specs={"M_Wood_Aged":("wood",(91,55,34),8.0),"M_Wall_Plaster":("plaster",(119,112,96),12.0),
    "M_Tile_Stone":("tile",(66,65,58),20.0),"M_Concrete_Damp":("concrete",(48,52,49),12.0),
    "M_Metal_Oxidized":("metal",(61,69,65),4.0),"M_Fabric_Dark":("fabric",(54,43,38),5.0),
    "M_Forest_Ground":("concrete",(34,47,34),12.0),"M_Tree_Bark":("wood",(43,29,20),2.0),"M_Leaves":("fabric",(31,48,35),1.0)}
    out={}
    for name,(kind,base,tile) in specs.items():
        f=make_maps(name,kind,base)
        out[name]=pbr(name,[import_tex(f[0],name+"_A",True),import_tex(f[1],name+"_N",False),import_tex(f[2],name+"_ORM",False)],tile)
    return out

def actor(mesh,loc,scale,mat=None,rot=None,collision=True):
    a=unreal.EditorLevelLibrary.spawn_actor_from_class(unreal.StaticMeshActor,V(*loc),R(0,0,0) if rot is None else rot)
    c=a.static_mesh_component; c.set_static_mesh(mesh); a.set_actor_scale3d(V(*scale))
    if mat: c.set_material(0,mat)
    c.set_mobility(unreal.ComponentMobility.STATIC); c.set_actor_enable_collision(collision); return a
def box(loc,size,mat,rot=None): return actor(CUBE,loc,(size[0]/100,size[1]/100,size[2]/100),mat,rot)
def cylinder(loc,radius,height,mat): return actor(CYL,loc,(radius/50,radius/50,height/100),mat)
def sphere(loc,radius,mat): return actor(SPHERE,loc,(radius/50,radius/50,radius/50),mat)
def ellipsoid(loc,size,mat): return actor(SPHERE,loc,(size[0]/100,size[1]/100,size[2]/100),mat)
def cone(loc,radius,height,mat): return actor(CONE,loc,(radius/50,radius/50,height/100),mat)
def wall_x(x,y1,y2,z,thick,height,mat): box((x,(y1+y2)/2,z),(thick,y2-y1,height),mat)
def wall_y(y,x1,x2,z,thick,height,mat): box(((x1+x2)/2,y,z),(x2-x1,thick,height),mat)
def lamp(loc,color=(255,190,130),intensity=850):
    l=unreal.EditorLevelLibrary.spawn_actor_from_class(unreal.PointLight,V(*loc),R(0,0,0)); c=l.light_component
    c.set_light_color(unreal.LinearColor(color[0]/255,color[1]/255,color[2]/255,1))
    c.set_intensity(intensity); c.set_attenuation_radius(850); c.set_cast_shadows(False); return l

def build_room(m):
    box((0,0,-18),(2600,2000,36),m["M_Wood_Aged"])
    box((0,0,295),(2600,2000,25),m["M_Wall_Plaster"])
    for x in (-1300,1300):
        for a,b in [(-1000,-760),(-540,-110),(110,540),(760,1000)]:
            wall_x(x,a,b,145,35,290,m["M_Wall_Plaster"])
        for y in (-650,0,650):
            wall_x(x,y-110,y+110,65,35,40,m["M_Wall_Plaster"])
            wall_x(x,y-110,y+110,270,35,40,m["M_Wall_Plaster"])
    wall_y(1000,-1300,1300,145,35,290,m["M_Wall_Plaster"])
    wall_y(-1000,-1300,-500,145,35,290,m["M_Wall_Plaster"]); wall_y(-1000,500,1300,145,35,290,m["M_Wall_Plaster"])
    for x in (-190,190):
        for a,b in [(-1000,-650),(-450,-100),(100,450),(650,1000)]: wall_x(x,a,b,145,18,290,m["M_Wall_Plaster"])
        for y in (-550,0,550):
            box((x,y,265),(32,120,28),m["M_Wood_Aged"])
            for yy in (y-55,y+55): box((x,yy,135),(32,12,270),m["M_Wood_Aged"])
    for y in (-330,330):
        for a,b in [(-1300,-820),(-650,-190),(190,650),(820,1300)]: wall_y(y,a,b,145,18,290,m["M_Wall_Plaster"])
    for x in (-1280,1280,-180,180): box((x,0,8),(18,1950,16),m["M_Wood_Aged"])
    for y in (-980,980,-330,330): box((0,y,8),(2550,18,16),m["M_Wood_Aged"])
    # Deep-set window frames and cold, opaque glass surfaces.
    for x in (-1280,1280):
        for y in (-650,0,650):
            box((x,y,175),(22,190,150),m["M_Metal_Oxidized"])
            box((x+(-14 if x<0 else 14),y,175),(5,164,126),m["M_Concrete_Damp"])
            for yy in (y-82,y+82): box((x,yy,175),(30,8,145),m["M_Wood_Aged"])
            box((x,y,175),(30,5,145),m["M_Wood_Aged"])
    # Distinct room floor finishes and worn central runner.
    for x in (-750,750):
        for y in (-650,650): box((x,y,3),(900,650,8),m["M_Tile_Stone"] if x<0 and y<0 else m["M_Wood_Aged"])
    box((0,0,4),(130,1850,7),m["M_Fabric_Dark"])
    # Lounge furniture and fireplace.
    box((-850,-650,52),(520,105,95),m["M_Fabric_Dark"]); box((-850,-600,118),(520,55,150),m["M_Fabric_Dark"])
    for x in (-1130,-570): box((x,-350,65),(180,180,90),m["M_Fabric_Dark"]); box((x,-350,125),(180,55,110),m["M_Fabric_Dark"])
    box((-850,-330,38),(300,150,55),m["M_Wood_Aged"]); box((-1250,-500,120),(55,450,230),m["M_Concrete_Damp"])
    box((-1210,-500,55),(65,310,25),m["M_Metal_Oxidized"])
    # Kitchen cabinetry, counters, sink, cold-storage and stove.
    for x in (-1120,-850,-580):
        box((x,650,55),(235,145,110),m["M_Wood_Aged"]); box((x,650,120),(242,152,18),m["M_Concrete_Damp"])
    box((-850,450,120),(820,130,22),m["M_Tile_Stone"]); box((-1200,820,145),(170,170,290),m["M_Metal_Oxidized"])
    box((-580,650,150),(260,160,25),m["M_Metal_Oxidized"])
    for x in (-650,-800,-950): cylinder((x,450,185),22,12,m["M_Metal_Oxidized"])
    # Dining table and six chairs.
    box((800,650,75),(430,210,22),m["M_Wood_Aged"])
    for x in (620,980):
        for y in (560,740): box((x,y,35),(22,22,80),m["M_Wood_Aged"])
    for x in (620,800,980):
        for y in (490,810):
            box((x,y,55),(95,85,18),m["M_Fabric_Dark"]); box((x,y+(-45 if y<650 else 45),105),(95,18,105),m["M_Wood_Aged"])
    # Bedroom, bed, side tables and wardrobe.
    box((800,-650,45),(500,720,75),m["M_Wood_Aged"]); box((800,-650,95),(480,690,45),m["M_Fabric_Dark"])
    box((800,-330,130),(510,45,190),m["M_Wood_Aged"])
    for x in (500,1100): box((x,-820,55),(145,130,110),m["M_Wood_Aged"]); cylinder((x,-820,118),12,8,m["M_Metal_Oxidized"])
    box((1150,-520,150),(180,330,290),m["M_Wood_Aged"])
    # Study desk, chair and piano-like instrument.
    box((-800,0,70),(430,170,28),m["M_Wood_Aged"])
    for x in (-980,-620): box((x,0,35),(22,145,70),m["M_Wood_Aged"])
    box((-800,75,120),(160,20,85),m["M_Fabric_Dark"])
    for i in range(5): box((-950+i*58,65,145),(42,28,45+(i%2)*18),m["M_Wood_Aged"])
    box((-520,0,70),(360,145,65),m["M_Wood_Aged"])
    for x in (-650,-520,-390): box((x,0,115),(95,12,15),m["M_Metal_Oxidized"])
    # Heavy timber leaves in the interior doorways.
    for x in (-190,190):
        for y in (-550,0,550):
            door=box((x,y,125),(18,92,245),m["M_Wood_Aged"])
            door.tags.append(unreal.Name("HouseDoor"))
            box((x+(-13 if x<0 else 13),y+34,125),(4,5,12),m["M_Metal_Oxidized"])
    # Scattered papers, wall pictures, trim and fixtures.
    for i in range(18):
        x=-1180+(i*137)%2350; y=-900+(i*223)%1750
        box((x,y,5),(random.randint(25,65),random.randint(18,45),3),m["M_Fabric_Dark"],R(0,0,random.randint(-15,15)))
    for x,y in [(-1280,-180),(-1280,250),(1280,-180),(1280,250)]:
        box((x,y,210),(8,95,125),m["M_Wood_Aged"]); box((x+(-6 if x<0 else 6),y,210),(3,75,105),m["M_Concrete_Damp"])
    for x,y in [(-700,-700),(-700,650),(700,-650),(700,650),(0,0)]:
        cylinder((x,y,285),18,20,m["M_Metal_Oxidized"]); sphere((x,y,265),22,m["M_Fabric_Dark"])
    # Cold cellar hatch and first stair run.
    box((0,820,8),(145,150,10),m["M_Metal_Oxidized"])
    for i in range(7): box((0,900+i*48,-i*18),(150,48,18),m["M_Concrete_Damp"])
    for x,y in [(-800,-650),(-800,650),(800,-650),(800,650),(0,-700),(0,0),(0,700)]: lamp((x,y,255),(255,194,139),650 if y else 500)


def build_exterior(m):
    # Wet, overgrown garden and a narrow approach to the front door.
    box((0,0,-75),(7200,7200,70),m["M_Forest_Ground"])
    box((0,-1700,-34),(430,1500,24),m["M_Concrete_Damp"])
    for side in (-1,1):
        for row,y in enumerate((-2050,-1250,-400,500,1400,2250)):
            for j in range(3):
                x=side*(1750+j*520+(row%2)*180)
                if abs(x)<1500 and -1100<y<1100: continue
                trunk_h=260+random.randint(-35,80)
                cylinder((x,y,trunk_h/2-35),18+random.randint(0,8),trunk_h,m["M_Tree_Bark"])
                cone((x,y,trunk_h+30),145,280,m["M_Leaves"])
                cone((x,y,trunk_h+155),112,235,m["M_Leaves"])
    for i in range(24):
        x=random.choice((-1,1))*random.randint(1500,2700); y=random.randint(-1800,1800)
        cylinder((x,y,8),random.randint(5,11),random.randint(70,170),m["M_Tree_Bark"])
    for side in (-1,1):
        for y in range(-1700,1800,180):
            x=side*1580
            cylinder((x,y,55),7,110,m["M_Tree_Bark"])
            box((x,y,105),(12,12,12),m["M_Tree_Bark"])
        for y in range(-1600,1700,360):
            box((side*1580,y,45),(12,360,8),m["M_Tree_Bark"])
    lamp((0,-1250,260),(158,183,190),420)

def build_basement(m):
    # A fully dressed subterranean service room, offset beyond the north service wing.
    box((0,2350,-560),(1500,1250,35),m["M_Concrete_Damp"])
    box((0,2350,-210),(1500,1250,25),m["M_Concrete_Damp"])
    wall_x(-750,1725,2975,-385,30,350,m["M_Concrete_Damp"])
    wall_x(750,1725,2975,-385,30,350,m["M_Concrete_Damp"])
    wall_y(2975,-750,750,-385,30,350,m["M_Concrete_Damp"])
    wall_y(1725,-750,-170,-385,30,350,m["M_Concrete_Damp"])
    wall_y(1725,170,750,-385,30,350,m["M_Concrete_Damp"])
    for x in (-520,520):
        for y in (1950,2700):
            box((x,y,-385),(70,70,350),m["M_Metal_Oxidized"])
    for z in (-270,-315):
        cylinder((0,2350,z),12,1450,m["M_Metal_Oxidized"])
    box((-260,2550,-465),(420,300,160),m["M_Metal_Oxidized"])
    box((-260,2550,-360),(320,240,55),m["M_Wood_Aged"])
    for x in (-390,-260,-130):
        cylinder((x,2390,-350),18,170,m["M_Metal_Oxidized"])
    box((390,2180,-470),(300,90,160),m["M_Wood_Aged"])
    for i in range(6):
        box((390,2140+i*28,-390),(260,8,7),m["M_Metal_Oxidized"])
    for x,y in [(-620,1850),(620,1850),(-620,2850),(620,2850),(0,2300)]:
        lamp((x,y,-260),(184,42,27),220)
    for i in range(9):
        box((0,1040+i*58,-20-i*34),(190,62,20),m["M_Concrete_Damp"])
    box((0,1600,-330),(260,260,20),m["M_Metal_Oxidized"])


def dress_set(m):
    # Soft forms and furniture details to break the primitive blockout silhouette.
    for x in (-1000,-850,-700):
        ellipsoid((x,-650,112),(142,92,28),m["M_Fabric_Dark"])
        ellipsoid((x,-575,174),(138,34,88),m["M_Fabric_Dark"])
    for x in (-1130,-570):
        ellipsoid((x,-350,111),(150,150,34),m["M_Fabric_Dark"])
    # Rug border, worn cushions and a small stack of books.
    box((-850,-330,8),(360,210,4),m["M_Fabric_Dark"])
    for i in range(4):
        box((-1120+i*25,-300,16+i*7),(95,65,10),m["M_Wood_Aged"],R(0,0,(i-2)*3))
    # Kitchen sink basin, faucet and cabinet pulls.
    box((-850,450,135),(250,82,8),m["M_Metal_Oxidized"])
    for x in (-950,-850,-750):
        cylinder((x,573,72),4,35,m["M_Metal_Oxidized"])
    cylinder((-850,450,168),5,55,m["M_Metal_Oxidized"])
    cylinder((-820,450,190),5,65,m["M_Metal_Oxidized"])
    # Dining chair upholstery and table centrepiece.
    for x in (620,800,980):
        for y in (490,810):
            ellipsoid((x,y,68),(88,76,24),m["M_Fabric_Dark"])
    cylinder((800,650,94),14,38,m["M_Metal_Oxidized"])
    ellipsoid((800,650,123),(58,48,30),m["M_Leaves"])
    # Bedroom pillows, folded blanket and bedside lamp.
    for x in (690,910):
        ellipsoid((x,-420,126),(150,95,24),m["M_Fabric_Dark"])
    ellipsoid((800,-850,125),(430,85,24),m["M_Fabric_Dark"])
    cylinder((500,-820,155),8,70,m["M_Metal_Oxidized"])
    ellipsoid((500,-820,192),(36,36,22),m["M_Fabric_Dark"])
    # Study books, paper piles, desk lamp and a recognisable keyboard.
    for i in range(12):
        box((-1040+(i%4)*52,40+(i//4)*38,156+(i%3)*7),(42,28,8),m["M_Wood_Aged"],R(0,0,(i%3)-1))
    cylinder((-650,-30,135),7,38,m["M_Metal_Oxidized"])
    ellipsoid((-650,-30,158),(48,42,20),m["M_Fabric_Dark"])
    for i in range(18):
        box((-675+i*17,0,119),(14,52,4),m["M_Wall_Plaster"])
    # Grandfather clock and framed family portraits in the hall.
    box((0,-880,160),(90,38,235),m["M_Wood_Aged"])
    cylinder((0,-855,205),32,8,m["M_Metal_Oxidized"])
    box((0,-850,205),(3,3,44),m["M_Wall_Plaster"])
    box((0,-850,205),(30,3,3),m["M_Wall_Plaster"])
    for x,y in [(-1200,-150),(-1200,250),(1200,-150),(1200,250)]:
        box((x,y,215),(10,125,155),m["M_Wood_Aged"])
        box((x+(-7 if x<0 else 7),y,215),(3,105,135),m["M_Fabric_Dark"])
    # Bookshelf, binders and scattered personal objects in the study.
    for z in (35,80,125,170,215):
        box((1050,0,z),(330,18,8),m["M_Wood_Aged"])
    for x in (900,1200):
        box((x,0,125),(14,35,245),m["M_Wood_Aged"])
    for i in range(20):
        x=910+(i%10)*27; z=53+(i//10)*82
        box((x,-10,z),(19,24,55+(i%3)*7),m["M_Fabric_Dark"],R(0,0,(i%3)-1))
    # Damp cellar: cable bundles, valve wheels and a warning panel.
    for z in (-300,-345):
        cylinder((-500,2350,z),5,850,m["M_Metal_Oxidized"])
    for y in (1980,2700):
        cylinder((650,y,-340),16,210,m["M_Metal_Oxidized"])
        cylinder((650,y,-230),36,8,m["M_Metal_Oxidized"])
    box((0,1720,-365),(180,20,110),m["M_Metal_Oxidized"])

def build():
    for p in (ROOT,TEX,MATS,MAPS): mkdir(p)
    if not CUBE or not CYL or not SPHERE or not CONE: raise RuntimeError("Basic engine meshes missing.")
    if not unreal.EditorLevelLibrary.new_level(MAPS+"/L_House_Prototype"): raise RuntimeError("Could not create level.")
    m=materials(); build_exterior(m); build_room(m); build_basement(m); dress_set(m)
    unreal.EditorLevelLibrary.spawn_actor_from_class(unreal.PlayerStart,V(0,-820,105),R(0,0,0))
    sky=unreal.EditorLevelLibrary.spawn_actor_from_class(unreal.SkyLight,V(0,0,0),R(0,0,0)); sky.light_component.set_intensity(.35)
    sun=unreal.EditorLevelLibrary.spawn_actor_from_class(unreal.DirectionalLight,V(0,0,500),R(-18,-35,0)); sun.light_component.set_intensity(.35)
    fog=unreal.EditorLevelLibrary.spawn_actor_from_class(unreal.ExponentialHeightFog,V(0,0,0),R(0,0,0)); fog.component.set_fog_density(.018)
    pp=unreal.EditorLevelLibrary.spawn_actor_from_class(unreal.PostProcessVolume,V(0,0,0),R(0,0,0))
    pp.set_editor_property("unbound",True)
    pp.settings.set_editor_property("bloom_intensity",.25); pp.settings.set_editor_property("vignette_intensity",.38)
    pp.settings.set_editor_property("film_grain_intensity",.12)
    unreal.EditorLevelLibrary.save_current_level()
    unreal.log("THE HOUSE: L_House_Prototype created with modular house geometry and packed PBR materials.")

try: build()
except Exception: unreal.log_error("THE HOUSE build failed:\n"+traceback.format_exc())
