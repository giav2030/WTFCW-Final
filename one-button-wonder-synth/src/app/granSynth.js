"use client"; // run this component in the browser
import { useRef, useState } from "react";
import toWav from "audiobuffer-to-wav";
import * as Tone from "tone";
import Grid from "./grid";

const rand = (min, max) => Math.random() * (max - min) + min;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const labelStyle = { fontSize: 12, color: "#888" }; // small grey text for the subtle labels

function randomize(duration) {
    //picks random slice of the recording
    const length = rand(0.2, Math.min(2, duration)); //0.2 to 2 sec (shorter if file is short)
    const loopStart = rand(0, duration - length); // play anywhere while fits
    const grainSize = rand(0.05, 0.5);

    return {
        grainSize,
        overlap: grainSize * rand(0.2, 0.5), //overlap is a fraction of the grian size
        reverse: Math.random() < 0.3, //30% chance of playing backwards
        loopStart,
        loopEnd: loopStart + length,
        filterFreq: rand(300, 5000),
        delayFeedback: rand(0, 0.7),
        reverbWet: rand(0, 0.6),
    };
}

function downloadFile(blob, filename){
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); //invisible link
    a.href = url;
    a.download = filename; // download instead of opening
    a.click();
    URL.revokeObjectURL(url); //free memory
}

export default function GranSynth() {
    //to prevent instantiating new synths with each click and stack them
    const nodes = useRef(null); //holds the synth and effects between clicks
    const [settings, setSettings] = useState(null);
    const [pos, setPos] = useState({ x: 8, y: 8 }); // character starts near the middle
    const [marks, setMarks] = useState([]);// list of x y
    const [loaded, setLoaded] = useState(false);
    const [recording, setRecording] = useState(false);

    function handleMove(p) {
        setPos(p); //move character for now
        if (nodes.current && settings) applyPosition(p, settings); //only after first run
    }

    function toggleMark(){
        const isMarked = marks.some((m) => m.x === pos.x && m.y === pos.y);
        if(isMarked) {
            setMarks(marks.filter((m) => !(m.x === pos.x && m.y === pos.y)));
        } else {
            setMarks([...marks, pos]); //add(a new array so reactnotices the change)
        }
    }
    //position p shifts the random settings
    function applyPosition(p, s) {
        const { player, filter, delay, reverb } = nodes.current;
        const right = p.x / 15 // 0 at left 1 at right
        const up = (15 - p.y) / 15; // 0 at bottom 1 at top

        //xaxis speed and space
        player.playbackRate = 2 ** ((p.x - 8) / 4); // imddle = normal every 4steps doubles or halves
        reverb.wet.rampTo(s.reverbWet + (1 - right) * 0.3, 0.2);
        delay.feedback.rampTo(Math.min(s.delayFeedback + (1 - right) * 0.2, 0.85), 0.2);

        // yaxis pitch and filter
        player.detune = (8 - p.y) * 100; // one semitone per row, middle is normal
        filter.frequency.rampTo(s.filterFreq * (0.5 + up), 0.2);
        filter.Q.rampTo(1 + up * 4, 0.2);
    }

    async function handleFile(e) {
        const file = e.target.files[0];
        if (!file) return; //user cancelled the file picker

        await Tone.start()

        //build once
        if (!nodes.current) {
            const recorder = new Tone.Recorder();
            const reverb = new Tone.Reverb(2).toDestination();
            reverb.connect(recorder)//reverb feeds the speakers and the recorder
            const delay = new Tone.FeedbackDelay("8n", 0.3).connect(reverb);
            const filter = new Tone.Filter(1000, "lowpass").connect(delay);
            const player = new Tone.GrainPlayer().connect(filter);
            player.loop = true;
            nodes.current = { player, filter, delay, reverb, recorder };
        }

        // turn chosen file into url?
        const url = URL.createObjectURL(file);
        setLoaded(false);
        await nodes.current.player.buffer.load(url); //wait until the audio is decoded
        setLoaded(true);
    }
    //OLD
    // function handleClick() {
    //     const { player, filter, delay, reverb } = nodes.current;
    //     const s = randomize(player.buffer.duration);

    //     //grains plain properties set them directly
    //     player.grainSize = s.grainSize;
    //     player.overlap = s.overlap;
    //     player.reverse = s.reverse;
    //     player.loopStart = s.loopStart;
    //     player.loopEnd = s.loopEnd;

    //     //effects +speed+pitch : random values shifted by where the characterr starts
    //     applyPosition(pos, s);

    //     //start at the beginning of the loop region(only if not already playing)
    //     if (player.state !== "started") player.start(Tone.now(), s.loopStart);

    //     setSettings(s);
    // }
    //REPLACE BY NEW
    function applySettings(s, p){
        const {player} = nodes.current;
        player.grainSize = s.grainSize;
        player.overlap = s.overlap;
        player.reverse = s.reverse;
        player.loopStart = s.loopStart;
        player.loopEnd = s.loopEnd;

        applyPosition(p, s);
        if(player.state !== "started") player.start(Tone.now(), s.loopStart);
        setSettings(s);
    }

    function handleClick(){
        setMarks([]); // new sound means old marks are gone
        applySettings(randomize(nodes.current.player.buffer.duration), pos);
    }

    function handleStop() {
        nodes.current.player.stop();
    }

    function handleSave(){
        const data = { settings, pos, marks}; // needed to bring the sound back in terms of the json file
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json"});
        downloadFile(blob, "grain-settings.json");
    }

    async function handleLoadSettings(e){
            const file = e.target.files[0];
            if(!file) return;

            const data = JSON.parse(await file.text()); //file text object
            setPos(data.pos);
            setMarks(data.marks || []); // or brackets so files without marks still load
            applySettings(data.settings, data.pos);
        }
    async function handleRecord(){
        const { recorder } = nodes.current;
        setRecording(true);
        recorder.start();

        await new Promise((resolve) => setTimeout(resolve,10000)); //wait 10 seconds

        const recorded = await recorder.stop(); //webm from browser recorder

        const url = URL.createObjectURL(recorded); //i give an url
        const buffer = await Tone.ToneAudioBuffer.fromUrl(url); //decode into raw audio
        URL.revokeObjectURL(url); 
        
        const wav = toWav(buffer.get()); //raw audio -> real wav data
        downloadFile(new Blob([wav], {type: "audio/wav"}), "grain-loop.wav");
        setRecording(false);
    }    



    return (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, minHeight: "80vh", fontFamily: "monospace" }}>
            <label style={labelStyle}>
                load sound <input type="file" accept="audio/*" onChange={handleFile} />
            </label>
            <label style={labelStyle}>
                load settings <input type="file" accept=".json" onChange={handleLoadSettings} disabled={!loaded} />
            </label>

            <span style={labelStyle}>↑ higher · brighter</span>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span style={labelStyle}>← slower · wetter</span>
                <Grid pos={pos} onMove={handleMove} marks={marks} onMark={toggleMark} />
                <span style={labelStyle}>faster · drier →</span>
            </div>
            <span style={labelStyle}>↓ lower · darker</span>

            <p style={labelStyle}>use arrows to move ←↑↓→  · press M to mark a spot · save before hitting run </p>
            <div>
                <button onClick={handleClick} disabled={!loaded}>play</button>
                <button onClick={handleStop} disabled={!loaded}>stop</button>
                <button onClick={toggleMark} disabled={!settings}>mark spot</button>
                <button onClick={handleSave} disabled={!settings}>save settings</button>
                <button onClick={handleRecord} disabled={!settings || recording}>
                    {recording ? "recording_" : "record 10s"}
                </button>
                {settings && <pre style={labelStyle}>{JSON.stringify(settings, null, 2)}</pre>}
            </div>
        </div>
    );
}