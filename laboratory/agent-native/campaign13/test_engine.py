import json
import tempfile
import unittest
from pathlib import Path
import custom
import sites
from evidence import compare,diagnostics,stamp,Stream,Files,write

class Contracts(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root=Path(tmp.name)

    def test_J41(self):
        call=lambda op,*args:sites.website(self.root,op,args)
        snap=call('list')
        for url in ['http://example.org','https://example.org@evil.org/','https://thanks-cohn.github.io.evil.org/',
                    sites.PUBLIC+'bad','https://x.test:443','https://x.test/?a','https://127.0.0.1/','https://x.test/%2e']:
            with self.assertRaises(ValueError):call('add','bad',url)
        key=list(call('add','Other','https://example.org/')['sites'])[-1]
        with self.assertRaises(ValueError):call('add','Other','https://example.org/')
        self.assertEqual(call('select',key)['selected'],key)
        self.assertNotIn(key,snap['sites'])
        self.assertEqual(call('remove',key,'confirm')['selected'],'canonical')
        for site in snap['sites'].values():
            self.assertTrue(sites.allowed(site,site['url']+'#test-burst'))
            self.assertFalse(sites.allowed(site,site['url']+'?test'))

    def test_J39(self):
        f=self.root/'test Ω.py'
        meta=f.with_suffix('.journey.json')
        m=json.loads((sites.HERE/'example.journey.json').read_bytes())
        write(meta,m)
        f.write_text("open('touched','w').close()\ndef run(sdk):sdk.action('assert_site')")
        info=custom.inspect_script(f)
        self.assertFalse((self.root/'touched').exists())
        f.write_text("def run(sdk):sdk.action('assert_site')")
        with self.assertRaises(ValueError):custom.execute(info,None,None)
        seen=[]
        custom.execute(custom.inspect_script(f),seen.append,lambda:None)
        self.assertEqual(seen,['assert_site'])
        for bad in [dict(api=2),dict(id='J00'),dict(requirements=['missing'])]:
            write(meta,dict(m,**bad))
            with self.assertRaises(ValueError):custom.inspect_script(f)
        write(meta,dict(m,timeout=1))
        f.write_text('def run(sdk):\n while True:pass')
        with self.assertRaises(TimeoutError):custom.execute(custom.inspect_script(f),seen.append,lambda:None)
        f.write_text("def run(sdk):print('x'*1000000);raise Exception()")
        with self.assertRaises(RuntimeError):custom.execute(custom.inspect_script(f),seen.append,lambda:None)

    def test_J24(self):
        row=dict(sequence=1,context='a',epochMs=1,monotonicNs=0,kind='screenshot',phase='attempt')
        actions=[row,dict(row,sequence=2)]
        result=compare(actions,[dict(row,phase='input')])
        self.assertEqual([r['association'] for r in result['joins']],['ambiguous']*2)
        self.assertEqual(len(diagnostics([row,dict(row,sequence=4,epochMs=1000)])['gaps']),2)
        self.assertEqual(diagnostics([row,dict(row,context='b')])['contexts'],2)
        self.assertEqual(compare(actions,[])['joins'][0]['association'],'unmatched')

    def test_J35(self):
        from desktop import recovery
        self.assertTrue(recovery('GOOGLE_TOKEN_EXPIRED',True,1))
        for code in ['GOOGLE_AUTH_CHANGED','GOOGLE_NETWORK','GOOGLE_ACCESS_DENIED','GOOGLE_QUOTA','GOOGLE_CHROME_SIGN_IN']:
            self.assertFalse(recovery(code,True,1))
        self.assertFalse(recovery('GOOGLE_AUTH_REQUIRED',False,1))
        self.assertFalse(recovery('GOOGLE_SCOPE_REQUIRED',True,0))
