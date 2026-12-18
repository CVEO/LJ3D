/* The catalogue, landing composition and guided route have independent orders. */
(function (L) {
  L.overview.aerial={cam:[285,-756,710],tgt:[-34,-212,64]};
  L.overview.tag='从樱顶看百步梯与樱花大道。打开地标导航自由漫游，或跟随导览走过四个学部。';
  const extras=[
    ['info_library','信息学部图书馆','Information Sciences Library',[-201,-1448,137],[-235,-1230,54]],
    ['info_teaching_1','信息学部一教','Teaching Building 1',[-217,-1675,116],[-235,-1532,58]],
    ['info_teaching_lab','教学实验大楼','Teaching Laboratories',[-182,-1750,119],[-137,-1630,61]],
    ['youyi_plaza','友谊广场','Youyi Plaza',[-203,-1745,100],[-234,-1629,38]],
    ['liesmars_main','测绘遥感信息工程全国重点实验室','LIESMARS',[-249,-1525,92],[-323,-1452,45],'测绘遥感国重'],
    ['zhihua_guan','智华馆','Zhihua Hall',[-66,-1568,95],[-120,-1456,43]],
    ['zhuoer_gym','卓尔体育馆','Zall Gymnasium',[-391,-512,119],[-611,-329,41]],
    ['lakefront','凌波门栈桥','Lingbo Pier',[906,492,110],[751,359,22]],
    ['physics_school','物理学院','School of Physics',[-209,-877,167],[-99,-692,46]],
    ['gongxuebu_market','工学部市场','Engineering Campus Market',[-744,35,90],[-646,14,31]],
    ['bayi_market','八一路市场','Bayi Road Market'],
    ['middle','附属中学','Affiliated Middle School',[-90,-1105,125],[-22,-1204,50]],
    ['primary_1','附属小学一校区','Primary School I'],
    ['primary_2','附属小学二校区','Primary School II',[-535,162,117],[-526,15,35]],
    ['kg_1','第一幼儿园','Kindergarten I'],
    ['kg_2','第二幼儿园','Kindergarten II',[-558,458,98],[-535,372,39]],
    ['kg_3','第三幼儿园','Kindergarten III']
  ];
  for(const [id,name,en,cam,tgt,short] of extras)
    L.landmarks.push({id,name,en,cam,tgt,short,tag:'点击鸟瞰视角，查看'+name+'与周边道路、建筑的位置关系。'});
  for(const [id,name,en,cam,tgt,z] of [
    ['survey_west','测绘学院 · 四教','School of Geodesy and Geomatics',[-203,-1573,48],[-165.55,-1578.5,42],65],
    ['remote_south','遥感学院 · 五教','School of Remote Sensing',[-341,-1626,48],[-339,-1586,43],66],
    ['cbd','信部二舍商业街','Dormitory 2',[-343,-1398,46.5],[-351,-1374.63,42.8],63],
    ['canteen','三四食堂 · 东梯','Xinghu Dining Hall',[-446,-1439,45],[-482,-1435,39],48],
    ['xinghu','星湖与曲桥','Xinghu Lake',[-365,-1522,100],[-402,-1437,35],41],
    ['stadium','九一二操场','912 Sports Ground',[215,21,221],[257,-181,55],72]
  ]) L.landmarks.push({id,name,en,cam,tgt,x:tgt[0],y:tgt[1],markerZ:z,base_z:tgt[2],local:true,
      layer:id==='xinghu'||id==='stadium'?'env':'ctx',tag:{
        survey_west:'从友谊广场往东，四教西侧是测绘学院的入口。',
        remote_south:'从广场向北看，五教的正门面向南侧。',
        cbd:'从二舍南侧的商铺走入通道，向东和向西均可穿出商业街。',
        canteen:'从星湖一侧沿外梯上行，抵达食堂二楼。',
        xinghu:'循曲桥经过湖心亭，西岸是三食堂和四食堂。',
        stadium:'从操场向南望去，行政楼的双塔落在中轴线上。'
      }[id]});
  const refine={
    wanlin_museum:[[-158,-326,76],[-57,-399,48]],
    library_main:[[-202,-744,204],[-61,-547,56]],
    luojia_gate:[[-548,-808,56],[-524,-756,32]],
    old_library:[[54,-159,143],[1,-4,93]],
    old_dorm:[[-61,-200,115],[18,-66,78]],
    admin_building:[[232,-153,124],[269,-311,76]],
    water_lab:[[-79,87,98],[-117,218,55]],
    taikang_biomed:[[-630,1445,163],[-770,1633,82]]
  };
  for(const lm of L.landmarks){
    if(refine[lm.id])[lm.cam,lm.tgt]=refine[lm.id];
    if(lm.id==='campus_hospital')lm.short='校医院';
    if(lm.id==='zhongnan_hospital')lm.short='中南医院';
    if(lm.id==='wanlin_museum')lm.short='万林艺术博物馆';
    if(lm.id==='youyi_plaza')lm.tag='从广场中央的雕塑望向一教，向西可达遥感学院，向东可达测绘学院。';
    if(lm.id==='info_library')lm.tag='越过运动场，宽台阶与竖向格栅勾勒出信息学部图书馆的入口。';
    if(lm.id==='lakefront')lm.tag='从湖面回看栈桥，沿东湖的水面结束这次校园漫游。';
  }
  // South to north, then east to the lake. Landing and return use the Yingding view.
  L.guide=[
    ['信部初见','youyi_plaza'],['星湖生活','xinghu'],['学习空间','info_library'],
    ['走进珞珈','luojia_gate'],['书香校园','library_main'],['艺术与建筑','wanlin_museum'],
    ['百步梯','old_dorm'],['樱顶','old_library'],['九一二中轴','admin_building'],
    ['运动场馆','zhuoer_gym'],['工学部','water_lab'],['医学部','taikang_biomed'],['东湖之滨','lakefront']
  ];
})(window.LUOJIA);
