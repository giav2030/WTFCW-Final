"use client"; // run this component in the browser
import { useRef, useState } from "react";
import * as Tone from "tone";
import Grid from "./grid";

const rand = (min,max) => Math.random() * (max - min) + min;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const labelStyle = { fontSize: 12, color: "#888" }; // small grey text for the subtle labels

const bassNotes =["C2", "D#2", "G2"];
const highNotes = ["C4", "D#4", "F4", "G4", "A#4", "C5"];

function randomize(){
    return {
        harmonicity: rand(0.5, 4),
        modulationIndex: rand(1, 20),
        filterFreq: rand(300, 5000),
        delayFeedback: rand(0, 0.7),
        reverbWet: rand(0, 0.6),
        intervalA: pick(["4n", "8n", "8t"]),
        intervalB: pick(["8n", "16n", "16t"]),
        probabilityB: rand(0.3, 1),
    };
}

export default function Synth(){
    //to prevent instantiating new synths with each click and stack them
    const nodes = useRef(null); //holds the synth and effects between clicks
    const [settings, setSettings] = useState(null);
    const [pos, setPos] = useState({ x: 8, y: 8 }); // character starts near the middle

    // turn the grid position (p) into sound changes, on top of the random settings (s)
    function applyPosition(p, s){
        const { synthA, synthB, filter, delay, reverb } = nodes.current;
        const right = p.x / 15;     // 0 at the left edge, 1 at the right edge
        const up = (15 - p.y) / 15; // 0 at the bottom, 1 at the top

        // x axis: left = slow and washy, right = fast and dry
        Tone.getTransport().bpm.rampTo(50 + right * 180, 0.1); // 50 to 230 bpm
        reverb.wet.rampTo(s.reverbWet + (1 - right) * 0.3, 0.2); // up to +0.3 reverb on the left
        delay.feedback.rampTo(Math.min(s.delayFeedback + (1 - right) * 0.2, 0.85), 0.2); // keep under 1 or the echoes never fade

        // y axis: up = higher, brighter and more resonant
        const cents = (8 - p.y) * 100; // one semitone per row, middle row = normal pitch
        synthA.detune.rampTo(cents, 0.1);
        synthB.detune.rampTo(cents, 0.1);
        filter.frequency.rampTo(s.filterFreq * (0.5 + up), 0.2); // half as bright at the bottom, 1.5x at the top
        filter.Q.rampTo(1 + up * 4, 0.2); // a little more resonance near the top
    }

    function handleMove(p){
        setPos(p);
        if(nodes.current && settings) applyPosition(p, settings); // only once the synth has been built
    }

    async function handleClick() {
        await Tone.start();

        // build these only during the first click
        if(!nodes.current){
            //fx chain from speackers to backwards
            const reverb = new Tone.Reverb(2).toDestination();
            const delay = new Tone.FeedbackDelay("8n", 0.3).connect(reverb);
            const filter = new Tone.Filter(1000, "lowpass").connect(delay);
            
            //two synths
            const synthA = new Tone.FMSynth().connect(filter) //low layer
            const synthB = new Tone.AMSynth().connect(filter) //high layer
            synthB.volume.value = -8; //quieter so sits on top

            //loops
            const loopA = new Tone.Loop((time) => {
                synthA.triggerAttackRelease(pick(bassNotes), "8n", time);
            }, "4n").start(0);
            const loopB = new Tone.Loop((time) => {
                synthB.triggerAttackRelease(pick(highNotes), "16n", time);
            }, "8n").start("8n");

            nodes.current = { synthA, synthB, filter, delay, reverb, loopA, loopB };
        }

        const transport = Tone.getTransport(); // gets the transport
        if(transport.state !== "started") transport.start(); //checks if the state started before, prevent stackup
        const { synthA, synthB, loopA, loopB} = nodes.current;
        const s = randomize();

        //sound
        synthA.set({harmonicity: s.harmonicity, modulationIndex: s.modulationIndex});
        synthB.set({harmonicity: s.harmonicity });
        applyPosition(pos, s); // filter, delay, reverb, tempo and pitch: random values + where the character stands

        //rhythm
        loopA.interval = s.intervalA;
        loopB.interval = s.intervalB;
        loopB.probablity = s.probabilityB;
        
        setSettings(s);
    }

    function handleStop(){
        Tone.getTransport().stop();
    }

    return (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, minHeight: "80vh", fontFamily: "monospace" }}>
            <span style={labelStyle}>↑ higher · brighter</span>

            {/* side labels sit left and right of the grid */}
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span style={labelStyle}>← slower · wetter</span>
                <Grid pos={pos} onMove={handleMove} />
                <span style={labelStyle}>faster · drier →</span>
            </div>

            <span style={labelStyle}>↓ lower · darker</span>

            <p>x {pos.x} · y {pos.y}</p>
            <p style={labelStyle}>use arrows to move</p>
            <div>
                <button onClick={handleClick}>run</button>
                <button onClick={handleStop}>stop</button>
            </div>
            {/* {settings && } */}
        </div>
    );
}



