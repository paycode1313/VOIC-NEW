import React from 'react';
import { Composition, Folder } from 'remotion';
import { Teaser } from './Teaser';
import { BoothLoop } from './booth/BoothLoop';
import { FPS, LOOP } from './booth/parts';
import timeline from './timeline.json';

// One teaser, two formats. The scenes read the canvas size and lay themselves out for each.
export const RemotionRoot: React.FC = () => (
    <Folder name="VOIC">
        <Composition id="Teaser-Web" component={Teaser} durationInFrames={timeline.durationInFrames} fps={timeline.fps} width={1920} height={1080} />
        <Composition id="Teaser-Mobile" component={Teaser} durationInFrames={timeline.durationInFrames} fps={timeline.fps} width={1080} height={1920} />
        {/* loop for the booth screen; frame LOOP - 1 (and the audio's last sample) flows back into frame 0 */}
        <Composition id="Booth-Loop" component={BoothLoop} durationInFrames={LOOP} fps={FPS} width={1920} height={1080} />
    </Folder>
);
