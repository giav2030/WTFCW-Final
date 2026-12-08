"use client";
import { useEffect } from "react";

const SIZE = 16; // 16x16 cells
const CELL = 20; // size of one cell in pixels

// pos = { x, y } of the character, onMove = function to call with the new position
export default function Grid({ pos, onMove, marks = [], onMark }) {
    // listen for arrow keys on the whole page
    useEffect(() => {
        function handleKey(e) {

            if(e.key === "m" || e.key === "M"){
                if(onMark) onMark();// only if the parent passed onMark
                return; //M does not move the character  so stop here 
            }
        
            let { x, y } = pos;
            if (e.key === "ArrowUp") y -= 1;
            else if (e.key === "ArrowDown") y += 1;
            else if (e.key === "ArrowLeft") x -= 1;
            else if (e.key === "ArrowRight") x += 1;
            else return; // ignore every other key

            e.preventDefault(); // stop the arrows from scrolling the page

            // keep the character inside the grid (0 to 15)
            x = Math.max(0, Math.min(SIZE - 1, x));
            y = Math.max(0, Math.min(SIZE - 1, y));

            onMove({ x, y });
        }

        window.addEventListener("keydown", handleKey);
        return () => window.removeEventListener("keydown", handleKey); // clean up the old listener
    }, [pos, onMove, onMark]);

    // build all 256 cells, row by row
    const cells = [];
    for (let row = 0; row < SIZE; row++) {
        for (let col = 0; col < SIZE; col++) {
            const isPlayer = col === pos.x && row === pos.y;
            const isMarked = marks.some((m) => m.x === col && m.y === row);
            cells.push(
                <div
                    key={`${col}-${row}`}
                    style={{ 
                        background: isPlayer ? "#ffde00" : isMarked ? "#e0457b" : "#1d1d2b", 
                        border: "1px solid #2e2e44" }}
                />
            );
        }
    }

    return (
        <div
            style={{
                display: "grid",
                gridTemplateColumns: `repeat(${SIZE}, ${CELL}px)`,
                gridAutoRows: `${CELL}px`,
            }}
        >
            {cells}
        </div>
    );
}
