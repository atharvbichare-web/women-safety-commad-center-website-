from typing import Dict, Any, Optional, List

class PoseGestureAnalyzer:
    """
    Evaluates defensive body language and emergency distress hand signals using YOLO-Pose / MediaPipe keypoints.
    Strictly privacy-preserving: Analyzes purely geometric joint angles and relative positions; never stores facial or biometric attributes.
    """
    def __init__(self):
        pass

    def evaluate_pose(self, keypoints: Optional[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Keypoints format: dictionary with 'nose', 'left_shoulder', 'right_shoulder',
        'left_wrist', 'right_wrist', 'left_elbow', 'right_elbow', etc. [x, y, confidence].
        Returns distress score and detected posture type.
        """
        if not keypoints:
            return {'distress_score': 0.0, 'gesture': 'NONE', 'is_distress': False}

        # Check explicit pre-computed distress score if provided by scenario generator
        if 'distress_score' in keypoints:
            score = float(keypoints['distress_score'])
            return {
                'distress_score': score,
                'gesture': keypoints.get('gesture', 'DEFENSIVE_POSTURE' if score > 0.6 else 'NONE'),
                'is_distress': score >= 0.70
            }

        # Check defensive posture: Both wrists raised above corresponding shoulders (y coordinates in image are inverted)
        l_shoulder = keypoints.get('left_shoulder')
        r_shoulder = keypoints.get('right_shoulder')
        l_wrist = keypoints.get('left_wrist')
        r_wrist = keypoints.get('right_wrist')

        if l_shoulder and r_shoulder and l_wrist and r_wrist:
            # y decreases towards the top of the image
            is_l_raised = l_wrist[1] < l_shoulder[1]
            is_r_raised = r_wrist[1] < r_shoulder[1]

            if is_l_raised and is_r_raised:
                # Both hands raised defensively or in distress SOS gesture
                return {
                    'distress_score': 0.88,
                    'gesture': 'RAISED_HANDS_DEFENSIVE',
                    'is_distress': True
                }
            elif is_l_raised or is_r_raised:
                # Single hand raised (potential waving or mild defensive guard)
                return {
                    'distress_score': 0.45,
                    'gesture': 'SINGLE_ARM_RAISED',
                    'is_distress': False
                }

        return {'distress_score': 0.0, 'gesture': 'NONE', 'is_distress': False}

def distress_confidence(keypoints):
    analyzer = PoseGestureAnalyzer()
    return analyzer.evaluate_pose(keypoints)['distress_score']
