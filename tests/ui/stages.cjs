const assert = require('node:assert/strict');

// Start on Home in a fresh browser context. All text and choices here are synthetic.
module.exports = async function stages(page, width) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const role = (type, name) => page.getByRole(type, { name, exact: true });
  const button = (name) => role('button', name);
  const radio = (name) => role('radio', name);
  const check = (name) => role('checkbox', name);
  const field = (name) => role('textbox', name);
  const press = (name, key = 'Enter') => button(name).press(key);
  const checked = async (control, expected = true) =>
    assert.equal(await control.getAttribute('aria-checked'), String(expected));

  async function visibleFocus(control) {
    // Let any scroll caused by keyboard focus run. It must not blur the new input.
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    assert.ok(await control.evaluate((node) => node === document.activeElement &&
      parseFloat(getComputedStyle(node).outlineWidth) >= 2), `Missing visible focus on ${control}`);
  }

  async function inFirstView(control) {
    const bounds = await control.boundingBox();
    const tabs = await page.getByRole('tablist').boundingBox();
    assert.ok(bounds && tabs && bounds.y >= 0 && bounds.y + bounds.height <= tabs.y &&
      bounds.x >= 0 && bounds.x + bounds.width <= width, `${control} needs scrolling at width ${width}`);
  }

  async function onStage(stage) {
    await role('heading', stage).waitFor();
    await page.waitForFunction((name) => document.activeElement.getAttribute('role') === 'heading' &&
      document.activeElement.textContent === name, stage);
    for (const type of ['button', 'radio', 'checkbox', 'textbox']) {
      const adequate = await page.getByRole(type).evaluateAll((items) => items.every((item) => {
        const bounds = item.getBoundingClientRect();
        return bounds.width >= 48 && bounds.height >= 48;
      }));
      assert.ok(adequate, `${stage} has a small ${type} target`);
    }
  }

  async function advance(stage) {
    await press(`Continue to ${stage}`);
    await onStage(stage);
  }

  const exact = '  Synthetic text\nwrapped   \n  ';
  const supports = ['A familiar seat', 'Support from someone I trust', 'Synthetic seat cushion'];
  await role('tab', 'Church').press('Enter');
  await press('Begin Church Mode');
  await onStage('Prepare');
  await check('Water').press('Space');
  await checked(check('Water'));
  await visibleFocus(check('Water'));
  await check('Water').press('Space');
  await checked(check('Water'), false);
  await check(supports[0]).press('Enter');
  await check(supports[1]).press('Space');

  assert.equal(await button('Add a personal support').getAttribute('aria-expanded'), 'false');
  await press('Add a personal support', 'Space');
  assert.equal(await button('Hide personal support entry').getAttribute('aria-expanded'), 'true');
  await page.keyboard.press('Tab');
  const custom = field('Your own support (optional)');
  await visibleFocus(custom);
  await page.keyboard.type(supports[2]);
  await press('Hide personal support entry');
  await press('Add a personal support');
  assert.equal(await custom.inputValue(), supports[2]);
  await press('Save as an option');
  await checked(check(supports[2]), false);
  await press('Use it this visit');
  await checked(check(supports[2]));
  await visibleFocus(button('Remove from this visit'));
  await press('Hide personal support entry');
  await press('Show sleep check-in');
  await radio('Restful').press('ArrowDown');
  await checked(radio('Mixed'));
  await visibleFocus(radio('Mixed'));
  await press('Hide sleep check-in');
  await press('Show preparation notes');
  const preparation = field('Anything you want to remember before church?');
  await preparation.fill(exact);
  await press('Hide preparation notes');
  await press('Show preparation notes');
  assert.equal(await preparation.inputValue(), exact);

  await advance('Arrive');
  await inFirstView(button('Continue to Worship'));
  await inFirstView(button('Start breathing guide'));
  for (const label of supports) await page.getByText(label, { exact: true }).waitFor();
  await press('Start breathing guide');
  await page.getByText('Text guide · reduced motion').waitFor();
  await press('Pause breathing guide');
  await page.getByText('Guide paused.').waitFor();
  await press('Restart breathing guide');
  await press('Stop breathing guide');
  await advance('Worship');
  await inFirstView(button('Continue to Sermon'));
  assert.equal(await button('Start breathing guide').count(), 0);
  for (const label of supports) await page.getByText(label, { exact: true }).waitFor();

  await advance('Sermon');
  await field('Sermon notes (optional)').fill(exact);
  await advance('Fellowship');
  const exit = page.getByText(/It was good talking/);
  await inFirstView(exit);
  for (const capacity of [null, 'Very little', 'I can engage', 'I want to go deeper']) {
    if (capacity) {
      await radio(capacity).press('Space');
      await checked(radio(capacity));
    }
    await exit.waitFor();
    await press('Show conversation examples');
    for (const verb of ['Joining', 'Starting', 'Ending']) await role('heading', `${verb} a conversation`).waitFor();
    await press('Hide conversation examples');
  }

  await advance('Decompress');
  await inFirstView(button('Save and close'));
  const reflection = field('After-church reflection (optional)');
  const personal = field('What helps you decompress? (optional)');
  await press('Show reflection');
  await reflection.fill(exact);
  await press('Show check-in');
  await radio('Steadier').press('Space');
  await press('Hide check-in');
  await press('Show my decompression supports');
  await personal.fill(exact + ' extra');
  await press('Hide reflection');
  assert.equal(await personal.inputValue(), exact + ' extra');
  await press('Hide my decompression supports');
  await page.getByText('Saved', { exact: true }).waitFor();
  await page.reload();
  await onStage('Decompress');
  await press('Show reflection');
  assert.equal(await reflection.inputValue(), exact);
  await press('Show my decompression supports');
  assert.equal(await personal.inputValue(), exact + ' extra');
  await press('Show check-in');
  await checked(radio('Steadier'));
};
