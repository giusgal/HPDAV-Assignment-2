import './App.css';
import {useState, useEffect} from 'react'
import {fetchCSV} from "./utils/helper";
import ScatterplotContainer from "./components/scatterplot/ScatterplotContainer";
import ParallelCoordinatesContainer from "./components/parallelcoordinates/ParallelCoordinatesContainer";

function App() {
    console.log("App component function call...")
    const [data,setData] = useState([])
    // every time the component re-render
    useEffect(()=>{
        console.log("App useEffect (called each time App re-renders)");
    }); // if no dependencies, useEffect is called at each re-render

    useEffect(()=>{
        console.log("App did mount");
        fetchCSV("data/Housing.csv",(response)=>{
            console.log("initial setData() ...")
            setData(response.data);
        })
        return ()=>{
            console.log("App did unmount");
        }
    },[])

    const [selectedItems, setSelectedItems] = useState([])
    const [selectionSource, setSelectionSource] = useState(null) // Track source: 'scatterplot' or 'parallel'

    const controllerMethods= {
        updateSelectedItems: (items, source) =>{
            setSelectedItems(items.map((item) => {return {...item,selected:true}} ));
            setSelectionSource(source || 'scatterplot'); // Default to scatterplot if not specified
        }
    };

    return (
        <div className="App">
            <h1 className="title">Housing Data Analysis</h1>
            <div id={"MultiviewContainer"}>
                <div className="visualization-wrapper">
                    <div className="visualization-header">
                        <h2>Price vs Area Distribution</h2>
                    </div>
                    <div className="visualization-content">
                        <ScatterplotContainer 
                            scatterplotData={data} 
                            xAttribute={"area"} 
                            yAttribute={"price"} 
                            selectedItems={selectedItems}
                            selectionSource={selectionSource}
                            scatterplotControllerMethods={controllerMethods}
                        />
                    </div>
                </div>
                <div className="visualization-wrapper">
                    <div className="visualization-header">
                        <h2>Multi-dimensional Analysis</h2>
                    </div>
                    <div className="visualization-content">
                        <ParallelCoordinatesContainer 
                            data={data}
                            selectedItems={selectedItems}
                            selectionSource={selectionSource}
                            parallelCoordinatesControllerMethods={controllerMethods}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}

export default App;
