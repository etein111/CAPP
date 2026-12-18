"""Offline regression check: python3.11 tools/market_touch.py (Playwright + Chromium)."""
from pathlib import Path
from playwright.sync_api import sync_playwright


def check(browser, width):
    page = browser.new_page(viewport={'width': width, 'height': 844}, has_touch=True, is_mobile=True)
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto((Path(__file__).resolve().parents[1] / 'index.html').as_uri())
    page.tap('[data-page=game]')
    page.tap('.tile-market')
    pin = page.wait_for_selector('.mw-pin[data-world=sea]')
    pin.tap()
    day = page.wait_for_selector('.mw-guide .a-filter button:first-child')
    day.tap()
    for control in (pin, day):
        assert control.evaluate("b => b.isConnected && b.getAttribute('aria-pressed')==='true'")
    page.tap('.mw-guide .a-primary')
    assert page.evaluate("JSON.parse(localStorage['capp.arcade.v1']).game.days") == 40
    page.wait_for_selector('.a-pad[data-world=sea]')

    # Mount the paired controller against the real reducer with a held network reply.
    page.evaluate('''() => {
      let state=Arcade.change(Arcade.fresh(),0,{op:'start',v:'market',rev:0});
      window.moves=[];
      window.fetch=async (url,opts)=>{
        if(url!=='/api/play')throw Error('unexpected request');
        if(opts.body){
          const cmd=JSON.parse(opts.body);moves.push(cmd.v);
          if(typeof cmd.v==='number')await new Promise(done=>window.land=done);
          if(cmd.v==='buy'&&moves.length===3)return Response.json({error:'测试中断'},{status:409});
          state=Arcade.change(state,0,cmd);
          if(cmd.v==='roll')state.game.dice=[5,6];
        }
        return Response.json(Arcade.view(state,0));
      };
      const arcade=mountArcade('test',()=>{});
      arcade.setPair({...defaultPair,me:'cat'});
    }''')
    page.tap('.a-resume')
    page.tap('.m-roll')
    route = page.wait_for_selector('.m-actions .a-primary:not(.m-roll)')
    box = route.bounding_box()
    # Raw touch: Playwright's locator.tap() would silently wait out an inert board.
    x, y = box['x'] + box['width']/2, box['y'] + box['height']/2
    page.touchscreen.tap(x, y)
    page.wait_for_function('window.land !== undefined', timeout=500)
    assert page.evaluate('moves') == ['roll', 11]
    page.touchscreen.tap(x, y)
    page.tap('.m-tabs button:nth-child(2)')
    page.tap('.m-catalogue button:first-child')
    page.tap('.m-tiers button:last-child')
    heading = page.locator('.m-showroom strong')
    preview = heading.inner_text()
    assert preview.startswith('5 级') and page.evaluate('moves') == ['roll', 11]
    page.evaluate('land()')
    page.wait_for_selector('.m-walking')
    assert heading.inner_text() == preview
    page.tap('.m-tiers button:nth-child(3)')
    assert heading.inner_text().startswith('3 级')
    assert page.locator('.m-walking').count() == 1
    page.wait_for_selector('.a-pad[data-kind=market]:not(.m-busy)')
    assert heading.inner_text().startswith('3 级') and page.evaluate('moves') == ['roll', 11]
    page.tap('.m-actions .a-primary')
    page.wait_for_selector('#play-notice:visible')
    assert page.locator('#play-notice').inner_text() == '测试中断'
    page.tap('.m-actions .a-primary')
    page.wait_for_selector('.ms-hammer')
    assert page.evaluate('moves') == ['roll', 11, 'buy', 'buy']
    assert not errors, errors
    page.close()
    print(f'{width}px: atlas, dice, duplicate tap, delayed reply and walking preview passed')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width in (390, 320):
            check(browser, width)
        browser.close()
