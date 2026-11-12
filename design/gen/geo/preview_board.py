import re, sys, pathlib
S=pathlib.Path(sys.argv[1]); board=sys.argv[2]
blob={'50e7579f4d68623ff876545a99f796dc':'render/png/1-LT.png','c6ed15b11d00c6476d0c84df1fc0cb15':'render/png/2-LLT.png','41211c6ebea0ddf09c49c99735741385':'render/png/3-KTT.png','d95c961895298325f7fb167e14500adc':'render/png/4-JST.png','f7018c1547630abb80d4044610caead0':'render/png/5-HUZI.png','1ddaba06fb5cc47a8a1e5e1efc202b24':'render/png/6-666.png','cd9a881f2bf197ddd280d93635de0c11':'render/png/7-CCS.png','be333be78248ad2bf771a79b31d9689b':'render/png/8-DDT.png'}
for n,i in [('Warren','de203ea19a019c844d7364a3f5c80fb5'),('Fannin','d6dcf360f1e481958a5177bc5062abb5'),('Hurts','b139415703aa936ada33c0105adaeca4'),('HarrisonJr','5132a2e2f1cbf4b462357dc257c450b2'),('Pierce','7225f516caf9fba77f685b46041264a2'),('Daniels','354d20b4410b9086574e1f8b60c4f1ac'),('BAllen','61df0f5e669ea7208892911cbb8723eb'),('Corum','a1459ff8e390cf907f756ef51340c858'),('Jeanty','b6729b7ec3ab99ed8a8b16096db7a282'),('Adams','f728ca3be92eb2f7245eaae434c08097'),('Irving','49a31d79fcdc1b4904def77f8251cc97'),('GordonII','3b29dcfffaad119916626338355b2edd'),('Pickens','a0d1662f1c4bf54436d814c189620d2d'),('AJBrown','40638485cfcce0a4bb5aaf1358463c6f'),('Jefferson','230657f20cb3b099a992cce41f707eb1'),('PWashington','b2a4eb5367df0cf5f96a9391e0c8b5d4'),('London','3b1149a4e22c07f62959a3714678e1b3'),('Odunze','ab5a7e00555a26c270a08f636c5d9129'),('Evans','a4f46f4d794fa2ae560e0c8a70acda7e'),('Jacobs','742549430c52ec4fd610da5711f50ce8'),('Love','10018c8a62a972fdc30a29f9d02989d8'),('Hockenson','012bb71cd79114a56c5198412e02586d'),('Reichard','b5ed470b213d3afe30aa899325b8ba85'),('Bernard','09b429497c8e70b12d27c28a7dc06bd1')]:
    blob[i]=f'dl_assets/heads2/{n}.png'
src=(S/'look/project'/board).read_text()
body=re.search(r'<x-dc>(.*)</x-dc>',src,re.S).group(1)
helmet=re.search(r'<helmet>(.*?)</helmet>',body,re.S); head=helmet.group(1) if helmet else ''
body=body.replace(helmet.group(0),'') if helmet else body
body=body.replace('{{accent}}','#8B7CFF')
body=re.sub(r'/_blob/([0-9a-f]{32})', lambda m: 'file://'+str(S/blob.get(m.group(1),'missing.png')), body)
left=re.findall(r'\{\{[^}]+\}\}',body)
(S/'geo'/(board+'.preview.html')).write_text(f'<!doctype html><html><head><meta charset="utf-8">{head}</head><body style="margin:0;background:#000">{body}</body></html>')
print('unresolved holes:', sorted(set(left)))
